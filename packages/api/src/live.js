// The shared demo database.
// Until the FastAPI backend is connected, the customer app, staff app and admin portal share one store
// in the browser (they are served from one address: /, /staff/, /admin/). Every change is seen by the
// other apps straight away, also in other tabs, through the "storage" event.
// When VITE_API_URL is set, the backend and its WebSocket take this role; the screens stay the same.
import { useEffect, useReducer, useState, useCallback } from 'react';
import * as data from '@foodhub/data';

export const KEYS = {
  board: 'foodhub.board.v3',
  sold: 'foodhub.sold',
  complaints: 'foodhub.complaints',
  menu: 'foodhub.admin.menu',
  staff: 'foodhub.admin.staff',
  companies: 'foodhub.admin.companies',
  employees: 'foodhub.admin.employees',
  catering: 'foodhub.admin.catering',
  settings: 'foodhub.admin.settings',
  admins: 'foodhub.admin.admins',
  plans: 'foodhub.admin.plans',
  passRules: 'foodhub.admin.passRules',
  passes: 'foodhub.passes',
  credit: 'foodhub.credit' // company meal credit used, every channel
};
export const LIVE_EVENT = 'fh-live';

// Pristine copies, taken before anything is changed in place.
const BASE = {
  menu: data.MENU.map(m => ({ ...m })),
  staff: data.STAFF.map(s => ({ ...s })),
  companies: data.COMPANIES.map(c => ({ ...c })),
  employees: JSON.parse(JSON.stringify(data.COMPANY_EMPLOYEES)),
  windows: data.MEAL_WINDOWS.map(w => ({ ...w })),
  admins: data.ADMIN_USERS.map(u => ({ ...u })),
  domains: { ...data.COMPANY_DOMAINS },
  plans: JSON.parse(JSON.stringify(data.MEAL_PLANS)),
  passRules: { ...data.PASS_RULES }
};
const domainOf = id => Object.keys(BASE.domains).find(d => BASE.domains[d] === id) || '';
const priceOf = name => (BASE.menu.find(m => m.name === name) || {}).price || 0;
const hhmm = ts => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });

/* ---------- Starting data ---------- */

function seedBoard() {
  const now = Date.now();
  const desk = no => data.RUNNER_ORDERS.find(r => r.no === no);
  const adminOf = no => data.ADMIN_ORDERS.find(a => a.no === no) || {};
  const extra = (t, i) => ({ cust: adminOf(t.no).cust || (desk(t.no)?.name) || 'Walk-in', total: adminOf(t.no).total || t.items.reduce((s, x) => s + priceOf(x[0]) * x[1], 0), pay: adminOf(t.no).pay || 'UPI', refunded: 0, history: [], runner: t.type.startsWith('Desk') ? 'Ravi' : null, ...t, desk: desk(t.no) || null });
  const cooking = data.KITCHEN_TICKETS.map((t, i) => extra({ ...t, createdAt: now - t.secs * 1000, acceptedAt: now - t.secs * 1000, status: 'cooking', code: desk(t.no)?.code || String(1000 + i * 731) }, i));
  const older = [
    { no: 'FH-2039', type: 'Desk · F2 · D18', channel: 'App', items: [['Veg Fried Rice', 1, 'Chinese', '', '']], status: 'delivered', picked: true },
    { no: 'FH-2048', type: 'Desk · F3 · D7', channel: 'App', items: [['Masala Dosa', 1, 'Dosa', '', '']], status: 'ready', cust: 'Kiran' },
    { no: 'FH-2049', type: 'Desk · Ground · Reception', channel: 'App', items: [['Samosa (2 pcs)', 2, 'Snacks', '', ''], ['Masala Chai', 2, 'Tea & Coffee', '', '']], status: 'ready', cust: 'Guest' },
    { no: 'FH-2040', type: 'Pickup', channel: 'App', items: [['Veg Thali', 1, 'North Indian', '', '']], status: 'ready', code: '6612', cust: 'Meena' },
    { no: 'C-117', type: 'Counter', channel: 'POS', items: [['Idli Vada', 1, 'Dosa', '', '']], status: 'ready', code: '' },
    { no: 'FH-2036', type: 'Pickup', channel: 'App', items: [['Masala Dosa', 1, 'Dosa', '', '']], status: 'collected', code: '2210' },
    { no: 'FH-2031', type: 'Desk · F3 · D7', channel: 'App', items: [['Chicken Dum Biryani', 1, 'North Indian', '', '']], status: 'cancelled', refundedAll: true }
  ].map((t, i) => extra({ allergy: '', code: desk(t.no)?.code || '', ...t, createdAt: now - (900 + i * 60) * 1000, acceptedAt: now - (880 + i * 60) * 1000, readyAt: now - (300 - i * 40) * 1000 }, i))
    .map(t => (t.refundedAll ? { ...t, refunded: t.total } : t));
  return { tickets: [...cooking, ...older], soldOut: ['vbiryani'], bumped: 46, last: null, nextBill: 119, nextApp: 2050 };
}

// Sample meal-pass holders. Kiran (9000000002) has a running Lunch Pass 20 to try in the app and at the counter.
function seedPasses() {
  const today = data.todayKey();
  const day = n => data.addDays(today, n);
  const plan = id => BASE.plans.find(p => p.id === id);
  let orderNo = 1600; // past orders paid with a pass
  const make = (id, planId, phone, name, startIn, usedDays, extra = {}) => {
    const p = plan(planId);
    const start = day(startIn);
    return {
      id, planId, planName: p.name, price: p.price, days: p.days, slots: JSON.parse(JSON.stringify(p.slots)),
      phone, name, start, bought: new Date(start + 'T09:00:00').getTime() - 864e5, payWith: 'UPI · GPay', paused: [], status: 'active',
      used: usedDays.map(([d, w = 'Lunch', amount = 120], i) => ({ order: 'FH-' + (orderNo += 3), day: day(d), window: w, amount, at: new Date(day(d) + 'T13:05:00').getTime(), by: i % 3 ? 'app' : 'counter' })),
      ...extra
    };
  };
  const weekdays = (from, to) => { const out = []; for (let i = from; i <= to; i++) { const d = new Date(day(i) + 'T12:00:00').getDay(); if (d && d < 6) out.push(i); } return out; };
  return [
    make('MP-1004', 'lunch20', '9000000002', 'Kiran', -11, weekdays(-11, -1).filter(d => d !== weekdays(-11, -1)[4]).slice(0, 7).map(d => [d, 'Lunch', [118, 120, 96, 120, 104, 120, 89][(-d) % 7]]), { paused: [day(weekdays(-11, -1)[4])] }),
    make('MP-1001', 'lunch20', '9000000002', 'Kiran', -41, weekdays(-41, -12).slice(0, 18).map(d => [d])),
    make('MP-1005', 'lunchsnack', '9000000011', 'Meena', -6, weekdays(-6, -1).flatMap(d => [[d], [d, 'Snacks', 45]])),
    make('MP-1006', 'lunch12', '9000000012', 'Rahul', -20, weekdays(-20, -1).filter((_, i) => i % 2 === 0).map(d => [d])),
    make('MP-1003', 'lunch20', '9000000013', 'Arjun', -25, weekdays(-25, -15).slice(0, 4).map(d => [d]), { status: 'cancelled', cancelledAt: new Date(day(-14) + 'T18:00:00').getTime(), refund: 1760, cancelledBy: 'Customer' }),
    make('MP-1007', 'lunch20', '9000000014', 'Divya', -27, weekdays(-27, -1).slice(0, 19).map(d => [d]))
  ];
}

export const SEEDS = {
  menu: () => BASE.menu.map(m => ({ ...m, live: m.id !== 'vbiryani', slots: m.cat === 'Beverages' || m.cat === 'Snacks' ? ['Breakfast', 'Lunch', 'Snacks', 'Dinner'] : ['Lunch', 'Dinner'] })),
  staff: () => BASE.staff.map(s => ({ ...s, active: true, onDuty: true })),
  companies: () => BASE.companies.map(c => ({ ...c, domain: domainOf(c.id), windows: [...data.CREDIT_WINDOWS], carry: false, active: true })),
  employees: () => Object.fromEntries(Object.entries(BASE.employees).map(([k, v]) => [k, v.map(([name, email, team, active]) => ({ name, email, team, active }))])),
  catering: () => data.CATERING_REQUESTS.map((r, i) => ({ ...r, company: i === 1 ? 'bp' : 'sgx', status: 'Pending', by: ['Sana', 'Aparna', 'Priya'][i] })),
  settings: () => ({ name: 'Sigmanix Cafeteria · Tower A', gstin: '', fssai: '', hours: BASE.windows.map(w => ({ id: w.id, from: w.from, to: w.to })), toggles: { desk: true, express: true, preorder: true, guest: true, whatsapp: true, sms: false }, runEvery: 15, maxPer15: 40 }),
  admins: () => BASE.admins.map(u => ({ ...u })),
  plans: () => JSON.parse(JSON.stringify(BASE.plans)),
  passRules: () => ({ ...BASE.passRules }),
  passes: seedPasses,
  credit: () => [],
  board: seedBoard,
  sold: () => ({}),
  complaints: () => []
};

/* ---------- Read and write ---------- */

const keyName = k => KEYS[k] || k;
export function read(k) {
  const key = keyName(k);
  try { const raw = localStorage.getItem(key); if (raw != null) return JSON.parse(raw); } catch { /* corrupt or blocked */ }
  return SEEDS[k] ? SEEDS[k]() : null;
}
export function write(k, valueOrFn) {
  const key = keyName(k);
  const next = typeof valueOrFn === 'function' ? valueOrFn(read(k)) : valueOrFn;
  try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* blocked */ }
  apply();
  window.dispatchEvent(new CustomEvent(LIVE_EVENT, { detail: { key } }));
  if (key === KEYS.board) releaseCancelled(next);
  return next;
}
// Starts the demo again in every app.
export function resetDemo() {
  Object.values(KEYS).forEach(k => localStorage.removeItem(k));
  Object.keys(localStorage).filter(k => k.startsWith('foodhub.admin.') && k !== 'foodhub.admin.session').forEach(k => localStorage.removeItem(k));
  apply();
  window.dispatchEvent(new CustomEvent(LIVE_EVENT, { detail: { key: '*' } }));
}

/* ---------- Keep the shared rules in step with the admin portal and the kitchen ---------- */

export function apply() {
  const menu = read('menu'), board = read('board'), sold = read('sold') || {};
  const off = new Set(board?.soldOut || []);
  menu.forEach(a => {
    let m = data.MENU.find(x => x.id === a.id);
    if (!m) { m = { c1: '#E8B85C', c2: '#C2410C', time: 10, tag: '', veg: true, sold: 0, ...a }; data.MENU.push(m); }
    const base = BASE.menu.find(x => x.id === a.id);
    Object.assign(m, { name: a.name, price: a.price, limit: a.limit, cat: a.cat, station: a.station, veg: a.veg, time: a.time ?? m.time, tag: a.tag ?? m.tag });
    m.sold = (a.sold ?? base?.sold ?? 0) + (sold[a.id] || 0);
    m.off = a.live === false || off.has(a.id);
  });

  const staff = read('staff');
  data.STAFF.splice(0, data.STAFF.length, ...staff.map(s => ({ ...s, inactive: s.active === false })));

  const companies = read('companies');
  companies.forEach(c => {
    const cur = data.COMPANIES.find(x => x.id === c.id);
    if (cur) Object.assign(cur, c); else data.COMPANIES.push({ ...c });
    if (c.domain) data.COMPANY_DOMAINS[c.domain] = c.id;
  });
  const employees = read('employees');
  Object.entries(employees).forEach(([k, list]) => { data.COMPANY_EMPLOYEES[k] = list.map(e => [e.name, e.email, e.team, e.active]); });

  const settings = read('settings');
  settings.hours.forEach(h => { const w = data.MEAL_WINDOWS.find(x => x.id === h.id); if (w) Object.assign(w, { from: h.from, to: h.to }); });
  Object.assign(data.LIVE, { runEvery: settings.runEvery, maxPer15: settings.maxPer15, toggles: { ...settings.toggles } });

  data.ADMIN_USERS.splice(0, data.ADMIN_USERS.length, ...read('admins'));

  data.MEAL_PLANS.splice(0, data.MEAL_PLANS.length, ...read('plans'));
  Object.assign(data.PASS_RULES, read('passRules'));
}
apply();

// Re-renders the component (use it once, near the top of each app) when anything shared changes.
export function useLive() {
  const [v, bump] = useReducer(x => x + 1, 0);
  useEffect(() => {
    const on = e => { if (e.type === 'storage' && e.key && !e.key.startsWith('foodhub.')) return; apply(); bump(); };
    window.addEventListener('storage', on);
    window.addEventListener(LIVE_EVENT, on);
    return () => { window.removeEventListener('storage', on); window.removeEventListener(LIVE_EVENT, on); };
  }, []);
  return v;
}

// Reads one shared list and keeps it up to date.
export function useShared(k) {
  const [value, setValue] = useState(() => read(k));
  useEffect(() => {
    const key = keyName(k);
    const on = e => { if (e.type === 'storage' ? e.key === key || e.key === null : (e.detail?.key === key || e.detail?.key === '*')) setValue(read(k)); };
    window.addEventListener('storage', on);
    window.addEventListener(LIVE_EVENT, on);
    return () => { window.removeEventListener('storage', on); window.removeEventListener(LIVE_EVENT, on); };
  }, [k]);
  const update = useCallback(fn => setValue(write(k, fn)), [k]);
  return [value, update];
}

/* ---------- Meal passes and company credit ---------- */
// A cancelled or voided order never uses up a pass meal or company credit: both go back, from whichever app cancelled it.
function release(gone) {
  const passes = read('passes') || [];
  if (passes.some(p => (p.used || []).some(u => gone.has(u.order)))) {
    write('passes', l => l.map(p => ((p.used || []).some(u => gone.has(u.order)) ? { ...p, used: p.used.filter(u => !gone.has(u.order)) } : p)));
  }
  if ((read('credit') || []).some(e => gone.has(e.order))) write('credit', l => l.filter(e => !gone.has(e.order)));
}
export const releaseOrder = orderNo => release(new Set([orderNo]));
export const releasePass = releaseOrder; // older name, kept for callers
function releaseCancelled(board) {
  const gone = new Set((board?.tickets || []).filter(t => t.status === 'cancelled').map(t => t.no));
  if (gone.size) release(gone);
}

/* ---------- The order board (kitchen, counter, runners, pickup TV, customers, admin) ---------- */
// Ticket status: new -> cooking -> ready -> out (desk) -> delivered | shelf
//                                       -> collected (pickup and counter) | served (dine-in); or cancelled

export const readBoard = () => read('board');
export const writeBoard = fn => write('board', fn);
export const resetBoard = () => { localStorage.removeItem(KEYS.board); localStorage.removeItem(KEYS.sold); apply(); window.dispatchEvent(new CustomEvent(LIVE_EVENT, { detail: { key: '*' } })); };
export const useBoard = () => useShared('board');
export const setStatus = (no, status, extra = {}) => b => ({ ...b, tickets: b.tickets.map(t => (t.no === no ? { ...t, status, ...extra } : t)) });
export const isDesk = t => t.type.startsWith('Desk');
export const isDone = t => ['delivered', 'shelf', 'collected', 'served'].includes(t.status);

// Stock: every sale and cancellation moves the "left today" count in every app.
export function addSold(items, sign = 1) {
  write('sold', s => {
    const n = { ...(s || {}) };
    items.forEach(([id, q]) => { n[id] = Math.max(-1e6, (n[id] || 0) + sign * q); });
    return n;
  });
}

// What the next step is for a ticket, for "Demo: next step" buttons.
export function nextStatus(t) {
  if (t.status === 'new') return 'cooking';
  if (t.status === 'cooking') return 'ready';
  if (t.status === 'ready') return isDesk(t) ? 'out' : t.type.startsWith('Dine') ? 'served' : 'collected';
  if (t.status === 'out') return 'delivered';
  return null;
}
export function stampFor(status) {
  const now = Date.now();
  return status === 'cooking' ? { acceptedAt: now } : status === 'ready' ? { readyAt: now } : status === 'out' ? { picked: true } : ['delivered', 'collected', 'served', 'shelf'].includes(status) ? { doneAt: now } : {};
}

// How the admin portal shows a ticket.
export function adminStatus(t) {
  if (t.status === 'cancelled') return 'Cancelled';
  if (t.status === 'new') return t.delayed ? 'Delayed' : 'New';
  if (t.status === 'cooking') return t.delayed || Date.now() - (t.acceptedAt || t.createdAt) > 15 * 60e3 ? 'Delayed' : 'Preparing';
  if (t.status === 'ready') return 'Ready';
  if (t.status === 'out') return 'On floor run';
  return 'Completed';
}
export function adminOrder(t) {
  return {
    no: t.no, cust: t.cust || t.desk?.name || 'Walk-in', type: t.type, ch: t.channel, status: adminStatus(t), total: t.total || 0,
    time: hhmm(t.createdAt), items: t.items.map(([n, q]) => [n, q, priceOf(n) * q]), pay: t.pay || '—',
    refunded: t.refunded || 0, history: t.history || [], runner: t.runner || null, createdAt: t.createdAt, slot: t.slot || null
  };
}
export { data as _data };
