// Meal pass rules, through the same API calls the apps make.
import { resetDemo } from './setup.mjs';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { api, read, releaseOrder } from '../packages/api/src/index.js';
import * as d from '../packages/data/src/index.js';

const today = d.todayKey();
const KIRAN = '9000000002'; // seeded with a running Lunch Pass 20 (MP-1004)
const pass = id => read('passes').find(p => p.id === id);
const lunchesLeft = id => d.passLeft(pass(id), 'Lunch');
const order = (extra = {}) => api.placeOrder({ items: [{ id: 'thali', qty: 1 }], mode: 'pickup', total: 126, passId: 'MP-1004', passAmount: 120, day: today, window: 'Lunch', cust: 'Kiran', ...extra });

beforeEach(resetDemo);

test('sample pass: active, lunch only, pays up to ₹120 and never more than the bill', () => {
  const p = d.currentPass(read('passes'), '+91' + KIRAN);
  assert.equal(p.id, 'MP-1004');
  assert.equal(d.passStatus(p), 'Active');
  assert.equal(d.passCover(p, { day: today, window: 'Snacks', amount: 80 }).amount, 0);
  assert.equal(d.passCover(p, { day: today, window: 'Lunch', amount: 300 }).amount, 120);
  assert.equal(d.passCover(p, { day: today, window: 'Lunch', amount: 70 }).amount, 70);
  assert.match(d.passCover(p, { day: today, window: null, amount: 70 }).why, /No meal time is open/);
});

test('one pass lunch a day, in the app or at the counter', async () => {
  const before = lunchesLeft('MP-1004');
  await order();
  assert.equal(lunchesLeft('MP-1004'), before - 1);
  const tickets = read('board').tickets.length;
  await assert.rejects(order({ items: [{ id: 'dosa', qty: 1 }], total: 74, passAmount: 74 }), /already used for lunch/);
  assert.equal(read('board').tickets.length, tickets, 'a refused order must not reach the kitchen');
  await assert.rejects(api.usePassAtCounter('MP-1004', { order: 'C-999', day: today, window: 'Lunch', amount: 100 }), /already used/);
});

test('concurrent orders on one pass use it once', async () => {
  const results = await Promise.allSettled(Array.from({ length: 5 }, () => order()));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(pass('MP-1004').used.filter(u => u.day === today).length, 1);
});

test('cancelled orders and voided bills give the meal back', async () => {
  const before = lunchesLeft('MP-1004');
  const o = await order();
  await api.cancelOrder(o.id);
  assert.equal(lunchesLeft('MP-1004'), before);
  await api.usePassAtCounter('MP-1004', { order: 'C-500', day: today, window: 'Lunch', amount: 110 });
  await api.usePassAtCounter('MP-1004', { order: 'C-500', day: today, window: 'Lunch', amount: 110 }); // retry
  assert.equal(lunchesLeft('MP-1004'), before - 1);
  releaseOrder('C-500');
  assert.equal(lunchesLeft('MP-1004'), before);
});

test('buying: refused while a long pass runs; renewal starts after the running pass', async () => {
  await assert.rejects(api.buyPass({ planId: 'lunch20', phone: KIRAN, name: 'Kiran', payWith: 'UPI' }), /Renewal opens/);
  const divya = d.currentPass(read('passes'), '9000000014'); // seeded pass ending within the renewal window
  const next = await api.buyPass({ planId: 'lunch12', phone: '9000000014', name: 'Divya', payWith: 'UPI' });
  assert.equal(next.start, d.addDays(d.passEnd(divya), 1));
  assert.equal(d.currentPass(read('passes'), '9000000014').id, divya.id);
  await assert.rejects(api.buyPass({ planId: 'lunch20', phone: '9000000014', name: 'Divya', payWith: 'UPI' }), /already have your next pass/);
  await assert.rejects(api.pausePass(divya.id, d.addDays(today, 1), true), /next pass is already bought/);
});

test('pausing: from tomorrow, up to the limit, extends the pass, and the pass does not pay that day', async () => {
  const p = await api.buyPass({ planId: 'lunchsnack', phone: '+919111111111', name: 'Test', payWith: 'UPI' });
  assert.equal(p.start, today);
  await api.pausePass(p.id, d.addDays(today, 1), true);
  assert.equal(d.passEnd(pass(p.id)), d.addDays(today, 30));
  await assert.rejects(api.pausePass(p.id, today, true), /from tomorrow/);
  for (let i = 2; i <= 5; i++) await api.pausePass(p.id, d.addDays(today, i), true);
  await assert.rejects(api.pausePass(p.id, d.addDays(today, 6), true), /up to 5 days/);
  await api.pausePass(p.id, d.addDays(today, 1), false);
  assert.equal(pass(p.id).paused.length, 4);
  assert.equal(d.passCover(pass(p.id), { day: d.addDays(today, 2), window: 'Lunch', amount: 100 }).amount, 0);
});

test('cancelling a pass refunds unused meals; a pass not started is refunded in full', async () => {
  const p = await api.buyPass({ planId: 'lunchsnack', phone: '+919111111111', name: 'Test', payWith: 'UPI' });
  await api.usePassAtCounter(p.id, { order: 'C-600', day: today, window: 'Snacks', amount: 40 });
  const r = await api.cancelPass(p.id);
  assert.equal(r.refund, Math.round(2900 * (20 * 120 + 19 * 50) / 3400));
  assert.equal(d.currentPass(read('passes'), '9111111111'), null);
  await assert.rejects(api.cancelPass(p.id), /already cancelled/);
  const next = await api.buyPass({ planId: 'lunch12', phone: '9000000014', name: 'Divya', payWith: 'UPI' });
  assert.equal((await api.cancelPass(next.id)).refund, next.price);
});
