// One API client shared by all three apps.
// While VITE_API_URL is empty, every call returns sample data so the screens work without a backend.
// When the FastAPI backend is ready, set VITE_API_URL and each function calls the endpoint named beside it.
// The mock answers follow the same rules the backend must enforce (approved e-mails, role checks, limits),
// so the screens already handle every refusal the real API can send.
import * as data from '@foodhub/data';
import { readBoard, writeBoard, setStatus, addSold, write, read } from './live.js';

const BASE = (import.meta.env && import.meta.env.VITE_API_URL) || '';
const useMock = !BASE;
const wait = (ms = 250) => new Promise(r => setTimeout(r, ms));

export class ApiError extends Error {
  constructor(message, code) { super(message); this.code = code; }
}
const refuse = (message, code = 'refused') => { throw new ApiError(message, code); };

async function http(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    let msg = `${method} ${path} failed: ${res.status}`;
    try { const j = await res.json(); if (j.detail) msg = typeof j.detail === 'string' ? j.detail : msg; } catch { /* not JSON */ }
    throw new ApiError(msg, res.status);
  }
  return res.status === 204 ? null : res.json();
}

/* ---------- Money checks: meal pass and company credit ---------- */
// Every check-and-charge runs inside exclusive(): one at a time across all tabs of this site (Web Locks API), or one at
// a time in this page where Web Locks is missing (Node tests). The function passed in is synchronous, so nothing can
// slip in between reading a balance and writing the charge. The backend must give the same guarantee in the database
// (see README, "Company meal credit").
let queue = Promise.resolve();
function exclusive(fn) {
  const locks = typeof navigator !== 'undefined' && navigator.locks;
  // async, so a refusal (a throw) becomes a rejected promise and always frees the lock: Node 24 keeps the lock held
  // when the callback throws synchronously.
  if (locks && locks.request) return locks.request('foodhub.money', async () => fn());
  const next = queue.then(() => fn());
  queue = next.catch(() => {});
  return next;
}

// Who is asking for company credit, and which company pays. The backend takes this from the signed-in account; the
// mock gets it from the request. companyForUser refuses inactive companies and employees HR has paused.
function creditAccount({ email, phone, companyId }) {
  return { company: data.companyForUser({ email, phone, companyId }), who: data.creditWho({ email, phone }) };
}
const rupeesText = n => '₹' + Number(n).toLocaleString('en-IN');
// Refuses unless all the credit asked for is still there. Returns the ledger entry to write, or null when no credit
// is asked for or this order (a retry) was already charged.
function checkCredit(account, { order, day, window, amount }) {
  if (!(amount > 0)) return null;
  const ledger = read('credit') || [];
  if (order && ledger.some(e => e.order === order)) return null;
  const c = data.creditCheck(ledger, { company: account.company, who: account.who, day, window, amount });
  if (c.amount < amount) refuse(c.why ? `${c.why}. Check the bill and try again.` : `Your meal credit changed: ${rupeesText(c.left)} left. Check the bill and try again.`, 'credit_changed');
  return { order, who: account.who, companyId: account.company.id, day, window, amount };
}
const writeCredit = (entry, by) => { if (entry) write('credit', l => [...(l || []), { ...entry, at: Date.now(), by }]); };

// Takes one meal off a pass for an order. The backend does this in the same transaction as the order or bill.
function chargePass(passId, { order, day, window, amount, by }) {
  const p = (read('passes') || []).find(x => x.id === passId);
  if ((p?.used || []).some(u => u.order === order)) return; // a retry of the same order is not charged twice
  const cover = data.passCover(p, { day, window, amount });
  if (cover.amount < amount) refuse(`${cover.why || 'Your meal pass changed'}. Check the bill and try again.`, 'pass_changed');
  write('passes', list => list.map(x => (x.id === passId ? { ...x, used: [...(x.used || []), { order, day, window, amount, at: Date.now(), by }] } : x)));
}

// Places an app or group-host order. Runs inside exclusive(), so it must stay synchronous.
function placeChecked(order, account) {
  // Everything is checked before anything is written, so a refused order leaves no ticket, credit or pass use behind.
  const credit = checkCredit(account, { order: null, day: order.day, window: order.window, amount: order.creditAmount });
  if (order.passId) {
    const p = (read('passes') || []).find(x => x.id === order.passId);
    const cover = data.passCover(p, { day: order.day, window: order.window, amount: order.passAmount });
    if (cover.amount < order.passAmount) refuse(`${cover.why || 'Your meal pass changed'}. Check the bill and try again.`, 'pass_changed');
  }
  // Last stock check against the shared counts, then the ticket goes onto the kitchen board.
  const want = {};
  order.items.forEach(l => { want[l.id] = (want[l.id] || 0) + l.qty; });
  const short = Object.keys(want).find(id => { const m = data.byId(id); return !data.isAvailable(m) || want[id] > data.remaining(m); });
  if (short) refuse(`${data.byId(short).name} just sold out. Remove it to continue.`, 'sold_out');
  let no;
  writeBoard(b => {
    no = 'FH-' + (b.nextApp || 2050);
    const p = order.placeObj || {};
    const code = data.newDeliveryCode();
    const type = order.mode === 'desk' ? `Desk · ${(p.where || '').split(' · ')[0].replace('Floor ', 'F')} · ${p.label || ''}`
      : order.mode === 'dine' ? `Dine-in · ${(order.place || '').replace('Table ', 'T')}` : 'Pickup';
    const opt = l => (l.opts ? [l.opts.spice, l.opts.size === 'large' ? 'Large' : null, ...(l.opts.addons || [])].filter(Boolean).join(' · ') : '');
    const t = {
      no, type, channel: order.group ? 'Group' : p.kind === 'table' ? 'Table QR' : 'App', status: 'new', code,
      items: order.items.map(l => [data.byId(l.id).name, l.qty, data.byId(l.id).station, opt(l), l.note || '']),
      allergy: order.allergy || '', createdAt: Date.now(), cust: order.cust || 'Guest', total: order.total || 0, pay: order.pay || '', slot: order.slotLabel || null,
      refunded: 0, history: [], runner: order.mode === 'desk' ? 'Ravi' : null,
      desk: order.mode === 'desk' ? { where: p.label, name: order.cust || 'Guest', floor: (p.where || 'Floor 2').split(' · ')[0], code } : null
    };
    return { ...b, nextApp: (b.nextApp || 2050) + 1, tickets: [...b.tickets, t] };
  });
  addSold(Object.entries(want));
  writeCredit(credit && { ...credit, order: no }, order.group ? 'group' : 'app');
  if (order.passId) chargePass(order.passId, { order: no, day: order.day, window: order.window, amount: order.passAmount, by: 'app' });
  const t = readBoard().tickets.find(x => x.no === no);
  return { id: no, code: t.code, status: 'Placed' };
}

export const DEMO = { customerOtp: '1234', emailOtp: '1234', adminOtp: '123456' };

export const api = {
  isMock: useMock,

  /* ---------- Customer sign-in ---------- */
  // POST /auth/otp  { phone }
  async sendOtp(phone) { if (useMock) { await wait(); return { sent: true }; } return http('/auth/otp', { method: 'POST', body: { phone } }); },
  // POST /auth/verify  { phone, code } -> { token, isNew, user }
  async verifyOtp(phone, code) {
    if (useMock) {
      await wait();
      if (code !== DEMO.customerOtp) refuse('That code did not match. Try again.', 'bad_code');
      const local = phone.replace(/^\+91/, '');
      const known = data.KNOWN_CUSTOMERS[local];
      const company = known?.companyId ? data.COMPANIES.find(c => c.id === known.companyId) : null;
      return { token: 'demo-' + local, isNew: !known, user: known ? { name: known.name, phone, email: known.email, companyId: company?.id || null, company: company?.name || null } : { name: '', phone, email: '', companyId: null, company: null } };
    }
    return http('/auth/verify', { method: 'POST', body: { phone, code } });
  },
  // POST /me/work-email  { email } -> sends a code to the work inbox. Only approved company domains are accepted.
  async sendWorkEmailCode(email) {
    if (useMock) {
      await wait();
      const c = data.companyForEmail(email);
      if (!c) refuse('This e-mail domain is not linked to a company here. Ask your HR team to sign up.', 'unknown_domain');
      const listed = (data.COMPANY_EMPLOYEES[c.id] || []).find(e => e[1].toLowerCase() === email.toLowerCase());
      if (listed && !listed[3]) refuse(`${c.name} has paused meal credit for this e-mail. Contact your HR team.`, 'inactive');
      return { sent: true, company: c.name };
    }
    return http('/me/work-email', { method: 'POST', body: { email } });
  },
  // PUT /me/work-email  { email } -> { companyId, company }. Links without a code: the domain must belong
  // to a company on the list and the employee must not be paused by HR.
  async linkWorkEmail(email) {
    if (useMock) {
      await wait();
      const c = data.companyForEmail(email);
      if (!c) refuse('This e-mail domain is not linked to a company here. Leave it empty, or ask your HR team to sign up.', 'unknown_domain');
      const listed = (data.COMPANY_EMPLOYEES[c.id] || []).find(e => e[1].toLowerCase() === email.toLowerCase());
      if (listed && !listed[3]) refuse(`${c.name} has paused meal credit for this e-mail. Contact your HR team.`, 'inactive');
      return { companyId: c.id, company: c.name, allowance: c.amount };
    }
    return http('/me/work-email', { method: 'PUT', body: { email } });
  },
  // POST /me/work-email/verify  { email, code } -> { companyId, company }
  async verifyWorkEmail(email, code) {
    if (useMock) {
      await wait();
      if (code !== DEMO.emailOtp) refuse('That code did not match.', 'bad_code');
      const c = data.companyForEmail(email);
      return { companyId: c.id, company: c.name, allowance: c.amount };
    }
    return http('/me/work-email/verify', { method: 'POST', body: { email, code } });
  },

  /* ---------- Staff sign-in ---------- */
  // POST /staff/pin  { pin, screen } -> { staff }. Refuses a PIN whose role may not open that screen.
  async staffSignIn(pin, screen) {
    if (useMock) {
      await wait(120);
      const s = data.staffByPin(pin);
      if (!s) refuse('PIN not recognised. Try again.', 'bad_pin');
      if (!data.canOpenScreen(s, screen)) refuse(`${s.name} (${s.role}) cannot open this screen. Ask the shift manager.`, 'wrong_role');
      return { staff: { name: s.name, role: s.role, ini: s.ini, manager: data.MANAGER_ROLES.includes(s.role) } };
    }
    return http('/staff/pin', { method: 'POST', body: { pin, screen } });
  },
  // POST /staff/manager-check { pin } -> ok. Used for voids, refunds and overrides.
  async managerCheck(pin) {
    if (useMock) { await wait(120); const s = data.staffByPin(pin); if (!s || !data.MANAGER_ROLES.includes(s.role)) refuse('That is not a manager PIN.', 'not_manager'); return { name: s.name }; }
    return http('/staff/manager-check', { method: 'POST', body: { pin } });
  },

  /* ---------- Admin sign-in ---------- */
  // POST /admin/otp { email } -> refuses e-mails that are not on the approved list
  async adminSendCode(email) {
    if (useMock) {
      await wait();
      if (!data.ADMIN_USERS.find(u => u.email === email.toLowerCase().trim())) refuse('This e-mail is not on the approved admin list. Ask the cafeteria admin to add you.', 'not_allowed');
      return { sent: true };
    }
    return http('/admin/otp', { method: 'POST', body: { email } });
  },
  // POST /admin/verify { email, code } -> { token, user }
  async adminVerify(email, code) {
    if (useMock) {
      await wait();
      if (code !== DEMO.adminOtp) refuse('That code did not match.', 'bad_code');
      const u = data.ADMIN_USERS.find(x => x.email === email.toLowerCase().trim());
      return { token: 'demo-admin', user: { ...u } };
    }
    return http('/admin/verify', { method: 'POST', body: { email, code } });
  },

  /* ---------- Orders ---------- */
  // GET /menu?cafeteria=...
  async menu() { if (useMock) { await wait(50); return data.MENU; } return http('/menu'); },
  // POST /orders  { items, mode, slot, place, day, window, creditAmount, passId, passAmount, total } -> { id, code }
  // creditAmount is the company credit the bill shows. The backend checks it against the shared daily balance and
  // refuses (credit_changed) if it is no longer all there, so the customer sees the new bill before paying.
  async placeOrder(order) {
    if (useMock) {
      await wait(500);
      if (order.channel === 'POS') return { id: order.no, ok: true }; // counter bills are already on the board
      if (order.creditAmount > (order.total || 0)) refuse('Meal credit cannot be more than the bill.', 'bad_amount');
      const account = creditAccount(order);
      if (order.group && !order.mode) {
        // Joining a colleague's group: the host places the order, but your own share of credit is used now.
        return exclusive(() => {
          writeCredit(checkCredit(account, { order: `GRP-${order.group}-${data.localPhone(order.phone)}`, day: order.day, window: order.window, amount: order.creditAmount }), 'group');
          return { ok: true };
        });
      }
      return exclusive(() => placeChecked(order, account));
    }
    return http('/orders', { method: 'POST', body: order });
  },
  // GET /orders/:id
  async order(id) { if (useMock) { await wait(); return { id, status: 'Preparing' }; } return http('/orders/' + id); },
  // POST /orders/:id/cancel  (only before the kitchen accepts it)
  async cancelOrder(id) {
    if (useMock) {
      await wait();
      const t = readBoard().tickets.find(x => x.no === id);
      if (t && t.status !== 'new') refuse('The kitchen has already started on this order, so it cannot be cancelled.', 'too_late');
      if (t) {
        writeBoard(setStatus(id, 'cancelled', { refunded: t.total, history: [...(t.history || []), 'Cancelled by the customer · full refund'] }));
        addSold(t.items.map(([n, q]) => [(data.MENU.find(m => m.name === n) || {}).id, q]).filter(x => x[0]), -1);
      }
      return { id, status: 'Cancelled', refund: 'Back to your UPI in 3–5 working days' };
    } return http(`/orders/${id}/cancel`, { method: 'POST' }); },
  // POST /support  { orderId, issue, note }
  async raiseComplaint(c) {
    if (useMock) {
      await wait();
      const ticket = 'HC-' + Date.now().toString().slice(-5);
      write('complaints', list => [{ id: ticket, orderId: c.orderId, issue: c.issue, note: c.note, photo: !!c.photo, cust: c.cust || 'Guest', phone: c.phone || '', at: Date.now(), status: 'Open', reply: '', refund: 0 }, ...(list || [])]);
      return { ...c, ticket };
    } return http('/support', { method: 'POST', body: c }); },
  // POST /catering  { room, date, time, people, package }
  async requestCatering(req) {
    if (useMock) {
      await wait();
      const id = 'CT-' + Date.now().toString().slice(-4);
      const needs = req.total > data.CATERING_RULES.approvalAbove;
      const when = new Date(`${req.date}T${req.time}`).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
      // Goes to the company's HR / finance portal (and the cafeteria admin) for approval, or straight to the kitchen plan.
      write('catering', list => [{ id, title: `${req.pkgName || req.package} · ${req.room.split(' · ')[0]}`, sub: `${req.people} people · ${when}${req.note ? ' · ' + req.note : ''}`, amt: req.total, company: req.company, status: needs ? 'Pending' : 'Approved', by: req.by || 'Employee', room: req.room, date: req.date, time: req.time, at: Date.now() }, ...(list || [])]);
      return { ...req, id, status: needs ? 'Waiting for approval' : 'Booked' };
    } return http('/catering', { method: 'POST', body: req }); },

  /* ---------- Meal pass ---------- */
  // GET /passes/plans -> plans on sale
  async passPlans() { if (useMock) { await wait(50); return data.MEAL_PLANS.filter(p => p.active !== false); } return http('/passes/plans'); },
  // POST /me/passes  { planId, payWith } -> pass. Production: creates a Razorpay order; the pass is switched on
  // only by the payment webhook (payment.captured), never by the app saying it paid.
  async buyPass({ planId, phone, name, payWith }) {
    if (useMock) {
      await wait(700);
      const plan = data.MEAL_PLANS.find(p => p.id === planId && p.active !== false);
      if (!plan) refuse('This plan is no longer on sale. Pick another one.', 'plan_off');
      const list = read('passes') || [];
      const cur = data.currentPass(list, phone);
      if (data.nextPass(list, phone)) refuse('You already have your next pass. You can buy another once it starts.', 'has_next');
      if (!data.canRenew(cur, data.PASS_RULES)) refuse(`Your pass runs until ${data.fmtDay(data.passEnd(cur))}. Renewal opens ${data.PASS_RULES.renewDays} days before it ends.`, 'too_early');
      const pass = {
        id: 'MP-' + Date.now().toString().slice(-5), planId, planName: plan.name, price: plan.price, days: plan.days, slots: JSON.parse(JSON.stringify(plan.slots)),
        phone: data.localPhone(phone), name, start: data.renewStart(cur), bought: Date.now(), payWith, paused: [], status: 'active', used: []
      };
      write('passes', l => [pass, ...(l || [])]);
      return pass;
    }
    return http('/me/passes', { method: 'POST', body: { planId, payWith } });
  },
  // PUT /me/passes/:id/pause  { day, paused }
  async pausePass(id, day, paused) {
    if (useMock) {
      await wait(200);
      const list = read('passes') || [];
      const p = list.find(x => x.id === id);
      if (!p) refuse('Pass not found.', 'not_found');
      if (paused) { const why = data.pauseProblem(p, day, list, data.PASS_RULES); if (why) refuse(why, 'cannot_pause'); }
      else if (day <= data.todayKey()) refuse('Past days cannot be changed.', 'past');
      write('passes', l => l.map(x => (x.id === id ? { ...x, paused: paused ? [...x.paused, day].sort() : x.paused.filter(d => d !== day) } : x)));
      return { ok: true };
    }
    return http(`/me/passes/${id}/pause`, { method: 'PUT', body: { day, paused } });
  },
  // POST /me/passes/:id/cancel  { by } -> { refund }. Admins cancel through the same call with their own token.
  async cancelPass(id, by = 'Customer') {
    if (useMock) {
      await wait(400);
      const p = (read('passes') || []).find(x => x.id === id);
      if (!p || p.status === 'cancelled') refuse('This pass is already cancelled.', 'cancelled');
      if (['Expired', 'Used up'].includes(data.passStatus(p))) refuse('This pass has ended, so there is nothing to cancel.', 'ended');
      const refund = data.passRefund(p, data.PASS_RULES);
      write('passes', l => l.map(x => (x.id === id ? { ...x, status: 'cancelled', cancelledAt: Date.now(), refund, cancelledBy: by } : x)));
      return { refund };
    }
    return http(`/me/passes/${id}/cancel`, { method: 'POST', body: { by } });
  },
  // POST /passes/:id/use  { order, day, window, amount } -> used at the counter (staff token)
  async usePassAtCounter(id, use) {
    if (useMock) { await wait(150); return exclusive(() => { chargePass(id, { ...use, by: 'counter' }); return { ok: true }; }); }
    return http(`/passes/${id}/use`, { method: 'POST', body: use });
  },
  // POST /credit/use  { phone, order, day, window, amount } -> charges company credit for a counter bill (staff token).
  // The backend looks the employee up by phone; the mock is also given their e-mail and company from the lookup.
  async useCreditAtCounter(use) {
    if (useMock) {
      await wait(150);
      const account = creditAccount(use);
      return exclusive(() => { writeCredit(checkCredit(account, use), 'counter'); return { ok: true }; });
    }
    return http('/credit/use', { method: 'POST', body: use });
  },

  // POST /admin/orders/:id/refund  { amount, reason, managerPin }
  async refund(id, amount, reason) { if (useMock) { await wait(); return { id, amount, reason, ref: 'RF-' + Date.now().toString().slice(-5) }; } return http(`/admin/orders/${id}/refund`, { method: 'POST', body: { amount, reason } }); }
};

export * from './live.js';

// Live order updates. In production this opens a WebSocket to `${VITE_WS_URL}/orders/:id`.
export function subscribeOrder(id, onUpdate) {
  const wsUrl = import.meta.env && import.meta.env.VITE_WS_URL;
  if (!wsUrl) return () => {};
  const ws = new WebSocket(`${wsUrl}/orders/${id}`);
  ws.onmessage = e => onUpdate(JSON.parse(e.data));
  return () => ws.close();
}
