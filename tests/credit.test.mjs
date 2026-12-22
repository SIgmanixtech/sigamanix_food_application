// Company meal credit: one daily allowance per employee, whichever way they order, even when requests race.
import { resetDemo } from './setup.mjs';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { api, read, write, writeBoard, setStatus, releaseOrder } from '../packages/api/src/index.js';
import { todayKey, tomorrowKey, creditLeftFor, creditWho, companyForUser } from '../packages/data/src/index.js';

const day = todayKey();
// Venu: Sigmanix Tech, ₹100 a day, lunch and snacks.
const VENU = { phone: '+919876543210', email: 'venu@sigmanix.com', companyId: 'sgx' };
const appOrder = (credit, extra = {}) => api.placeOrder({ items: [{ id: 'thali', qty: 1 }], mode: 'pickup', total: 126, day, window: 'Lunch', creditAmount: credit, cust: 'Venu', ...VENU, ...extra });
const counter = (order, amount, extra = {}) => api.useCreditAtCounter({ phone: '9876543210', email: VENU.email, companyId: 'sgx', order, day, window: 'Lunch', amount, ...extra });
const left = (who = VENU, d = day) => creditLeftFor(read('credit'), companyForUser(who), creditWho(who), d);
const tickets = () => read('board').tickets.length;
const refusedFor = code => e => e.code === code;

beforeEach(resetDemo);

test('an app order uses credit once; a second one the same day is refused and leaves no ticket', async () => {
  await appOrder(100);
  assert.equal(left(), 0);
  const before = tickets();
  await assert.rejects(appOrder(100), /No meal credit left today/);
  assert.equal(tickets(), before, 'a refused order must not reach the kitchen');
  await appOrder(0); // paying another way still works
});

test('credit spent in the app cannot be spent again at the counter', async () => {
  await appOrder(100);
  await assert.rejects(counter('C-200', 50), refusedFor('credit_changed'));
  assert.equal(read('credit').length, 1);
});

test('credit spent at the counter reduces what the app may use', async () => {
  await counter('C-201', 60);
  assert.equal(left(), 40);
  await assert.rejects(appOrder(100), /Your meal credit changed: ₹40 left/);
  await appOrder(40);
  assert.equal(left(), 0);
});

test('group orders share the same allowance (host order and joining a group)', async () => {
  await api.placeOrder({ group: 'AB12', items: [['thali', 1]], total: 126, creditAmount: 70, day, window: 'Lunch', ...VENU });
  assert.equal(left(), 30);
  await assert.rejects(appOrder(70, { group: 'CD34', mode: 'desk' }), refusedFor('credit_changed'));
  await appOrder(30, { group: 'CD34', mode: 'desk' });
  assert.equal(left(), 0);
});

test('concurrent orders cannot go over the daily limit', async () => {
  const results = await Promise.allSettled(Array.from({ length: 10 }, () => appOrder(100)));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.ok(results.filter(r => r.status === 'rejected').every(r => r.reason.code === 'credit_changed'));
  assert.equal(read('credit').reduce((s, e) => s + e.amount, 0), 100);
});

test('concurrent app, counter and group requests together stay within the limit', async () => {
  const results = await Promise.allSettled([
    appOrder(70), counter('C-300', 70), counter('C-301', 70),
    api.placeOrder({ group: 'EF56', items: [['dosa', 1]], total: 74, creditAmount: 70, day, window: 'Lunch', ...VENU }),
    appOrder(30), counter('C-302', 30)
  ]);
  const used = read('credit').reduce((s, e) => s + e.amount, 0);
  assert.ok(used <= 100, `used ${used}`);
  assert.equal(used, 100, 'one 70 and one 30 get through');
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 2);
});

test('the allowance belongs to the work e-mail: a second phone with the same e-mail gets nothing more', async () => {
  await appOrder(100);
  await assert.rejects(appOrder(50, { phone: '+919111100000' }), refusedFor('credit_changed'));
  assert.equal(left({ ...VENU, phone: '+919111100000' }), 0);
});

test('each day has its own allowance', async () => {
  await appOrder(100);
  await appOrder(100, { day: tomorrowKey() });
  assert.equal(left(VENU, tomorrowKey()), 0);
});

test('credit only works in the company meal times', async () => {
  await assert.rejects(appOrder(50, { window: 'Breakfast' }), /credit works for lunch and snacks only/);
  await assert.rejects(counter('C-400', 50, { window: 'Dinner' }), /lunch and snacks only/);
  await assert.rejects(appOrder(50, { window: null }), refusedFor('credit_changed'));
});

test('an employee HR has paused, or an inactive company, gets no credit on any channel', async () => {
  const kiran = { phone: '+919000000077', email: 'kiran@sigmanix.com', companyId: 'sgx' }; // paused in the sample data
  await assert.rejects(appOrder(50, kiran), /No company meal credit/);
  await assert.rejects(counter('C-401', 50, kiran), /No company meal credit/);
  write('companies', cs => cs.map(c => (c.id === 'sgx' ? { ...c, active: false } : c)));
  await assert.rejects(appOrder(50), /No company meal credit/);
});

test('credit cannot be more than the bill, and a guest cannot use any', async () => {
  await assert.rejects(appOrder(200, { total: 126 }), refusedFor('bad_amount'));
  await assert.rejects(api.placeOrder({ items: [{ id: 'thali', qty: 1 }], mode: 'pickup', total: 126, day, window: 'Lunch', creditAmount: 50 }), /No company meal credit/);
});

test('cancelling an order gives the credit back, whichever app cancels it', async () => {
  const a = await appOrder(100);
  await api.cancelOrder(a.id); // customer cancels
  assert.equal(left(), 100);
  const b = await appOrder(100);
  writeBoard(setStatus(b.id, 'cancelled')); // cafeteria cancels from admin or the kitchen
  assert.equal(left(), 100);
});

test('a voided counter bill gives the credit back; a retried bill is charged once', async () => {
  await counter('C-500', 80);
  await counter('C-500', 80); // the same bill sent again (retry)
  assert.equal(left(), 20);
  releaseOrder('C-500');
  assert.equal(left(), 100);
});

test('credit and meal pass in one order are all-or-nothing', async () => {
  const pass = await api.buyPass({ planId: 'lunch20', phone: VENU.phone, name: 'Venu', payWith: 'UPI' });
  const first = await appOrder(100, { total: 168, passId: pass.id, passAmount: 68 });
  assert.equal(left(), 0);
  assert.equal(read('passes').find(p => p.id === pass.id).used.length, 1);
  await api.cancelOrder(first.id);
  assert.equal(left(), 100);
  assert.equal(read('passes').find(p => p.id === pass.id).used.length, 0, 'the pass meal comes back too');
  // The pass is used at the counter; an app order asking for credit and the pass is refused whole.
  await api.usePassAtCounter(pass.id, { order: 'C-600', day, window: 'Lunch', amount: 120 });
  await assert.rejects(appOrder(100, { total: 168, passId: pass.id, passAmount: 68 }), refusedFor('pass_changed'));
  assert.equal(left(), 100, 'credit was not taken by the refused order');
});

test('at the counter, a refused credit charge undoes the pass meal taken for the same unfinished bill', async () => {
  const pass = await api.buyPass({ planId: 'lunch20', phone: VENU.phone, name: 'Venu', payWith: 'UPI' });
  await appOrder(100); // the day's credit is already spent in the app
  const used = () => read('passes').find(p => p.id === pass.id).used.length;
  // What the counter's finish() does: pass first, then credit; on any refusal no bill is made and the bill number is released.
  await api.usePassAtCounter(pass.id, { order: 'C-700', day, window: 'Lunch', amount: 120 });
  assert.equal(used(), 1);
  await assert.rejects(counter('C-700', 30), refusedFor('credit_changed'));
  releaseOrder('C-700');
  assert.equal(used(), 0, 'the pass meal is not lost when the bill is not made');
  assert.equal(left(), 0, 'the app order keeps its credit');
});
