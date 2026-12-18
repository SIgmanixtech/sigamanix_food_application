// One API client shared by all three apps.
// While VITE_API_URL is empty, every call returns sample data so the screens work without a backend.
// When the FastAPI backend is ready, set VITE_API_URL and each function calls the endpoint named beside it.
// The mock answers follow the same rules the backend must enforce (approved e-mails, role checks, limits),
// so the screens already handle every refusal the real API can send.
import * as data from '@foodhub/data';
import { readBoard, writeBoard, setStatus, addSold, write } from './live.js';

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
  // POST /orders  { items, mode, slot, place, useCredit } -> { id, code }
  async placeOrder(order) {
    if (useMock) {
      await wait(500);
      if (order.group && !order.mode) return { ok: true }; // joining a colleague's group: the host places the order
      if (order.channel === 'POS') return { id: order.no, ok: true }; // counter bills are already on the board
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
      const t = readBoard().tickets.find(x => x.no === no);
      return { id: no, code: t.code, status: 'Placed' };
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
