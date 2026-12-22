import React, { createContext, useContext, useMemo, useCallback, useEffect } from 'react';
import { usePersisted } from '@foodhub/ui';
import { byId, PLACES, TAX_RATE, MENU, remaining, isAvailable, todayKey, KNOWN_CUSTOMERS, NOT_JAIN, HAS_ONION_GARLIC, companyForUser, currentPass, passesOf, passCover, creditWho, creditLeftFor, creditWindows } from '@foodhub/data';
import { useBoard, writeBoard, setStatus, nextStatus, stampFor, useShared } from '@foodhub/api';

const Ctx = createContext(null);

// Rewards won on the wheel become vouchers. One voucher per order.
export const VOUCHERS = {
  'Free chai': { kind: 'item', item: 'chai' },
  'Free samosa': { kind: 'item', item: 'samosa' },
  'Mystery treat': { kind: 'item', item: 'coffee', label: 'Free filter coffee' },
  '10% off': { kind: 'pct', pct: 10, cap: 50 },
  '2x points': { kind: 'points' },
  '+20 pts': { kind: 'instant' }
};

// How a customer can pay. Payments go through Razorpay.
export const PAY_METHODS = [['gpay', 'UPI · GPay'], ['phonepe', 'UPI · PhonePe'], ['paytm', 'UPI · Paytm'], ['upi', 'Other UPI app'], ['card', 'Debit or credit card']];

// The order's progress comes from the shared kitchen board (the backend's WebSocket in production).
const LAST = { desk: 5, pickup: 4, dine: 3 };
function stageOf(o, t) {
  if (t.status === 'cancelled') return { status: 'cancelled', stage: 0 };
  const last = LAST[o.mode] || 5;
  const done = { status: 'done', stage: last, doneAt: t.doneAt || Date.now() };
  switch (t.status) {
    case 'new': return { status: 'active', stage: 0 };
    case 'cooking': return { status: 'active', stage: Date.now() - (t.acceptedAt || t.createdAt) > 45e3 ? 2 : 1 };
    case 'ready': return { status: 'active', stage: o.mode === 'dine' ? 2 : 3 };
    case 'out': return { status: 'active', stage: 4 };
    default: return done; // delivered, shelf, collected, served
  }
}
const left = m => (isAvailable(m) ? remaining(m) : 0);

export function StoreProvider({ children }) {
  const [user, setUser] = usePersisted('fh.user', null);
  const [place, setPlace] = usePersisted('fh.place', PLACES[0]);
  const [lines, setLines] = usePersisted('fh.cart', []);
  const [orders, setOrders] = usePersisted('fh.orders', []);
  const [points, setPoints] = usePersisted('fh.points', 340);
  const [lang, setLang] = usePersisted('fh.lang', 'English');
  const [diet, setDiet] = usePersisted('fh.diet', { Veg: false, Jain: false, 'No onion/garlic': false });
  const [notify, setNotify] = usePersisted('fh.notify', { whatsapp: true, offers: false });
  const [vouchers, setVouchers] = usePersisted('fh.vouchers', []); // [{ id, prize, won, used }]
  const [spin, setSpin] = usePersisted('fh.spin', null); // { date, prize }
  const [myCatering, setCatering] = usePersisted('fh.catering', []);
  const [myTickets, setTickets] = usePersisted('fh.tickets', []);
  const [board] = useBoard();
  const [sharedCatering] = useShared('catering');
  const [complaints] = useShared('complaints');
  const [passList] = useShared('passes'); // shared with the counter and the admin portal
  const [creditLedger] = useShared('credit'); // company credit used in the app, in group orders and at the counter
  // Meeting food and complaints show the answer from the company (HR) or the cafeteria admin.
  const catering = useMemo(() => myCatering.map(c => {
    const s = (sharedCatering || []).find(x => x.id === c.id);
    if (!s) return c;
    return { ...c, status: s.status === 'Approved' ? 'Booked' : s.status === 'Declined' ? 'Declined' : 'Waiting for approval', reason: s.reason || '' };
  }), [myCatering, sharedCatering]);
  const tickets = useMemo(() => myTickets.map(t => {
    const s = (complaints || []).find(x => x.id === t.id);
    return s ? { ...t, status: s.status, reply: s.reply, refund: s.refund } : t;
  }), [myTickets, complaints]);
  const [group, setGroup] = usePersisted('fh.group', null);

  // Drop cart lines for dishes that no longer exist, were taken off the menu or sold out.
  useEffect(() => {
    setLines(ls => {
      const ok = ls.filter(l => byId(l.id) && left(byId(l.id)) > 0);
      return ok.length === ls.length ? ls : ok;
    });
  }, [setLines, board.soldOut]);

  // Follow each open order on the kitchen board: accepted, ready, picked up, delivered, or cancelled by the cafeteria.
  useEffect(() => {
    const sync = () => setOrders(os => {
      let changed = false;
      const next = os.map(o => {
        const t = board.tickets.find(x => x.no === o.id);
        if (!t) return o;
        const st = o.status === 'active' ? stageOf(o, t) : { status: o.status, stage: o.stage };
        const refunded = t.refunded || 0;
        const n = { ...o, ...st, refunded, cancelledBy: t.status === 'cancelled' && !(t.history || []).some(h => h.includes('by the customer')) ? 'cafeteria' : o.cancelledBy };
        if (n.status === o.status && n.stage === o.stage && n.refunded === (o.refunded || 0) && n.cancelledBy === o.cancelledBy) return o;
        changed = true;
        return n;
      });
      return changed ? next : os;
    });
    sync();
    const iv = setInterval(sync, 3000);
    return () => clearInterval(iv);
  }, [board, setOrders]);

  const company = companyForUser(user);
  const allowance = company ? company.amount : 0;

  // Meal pass: the one running today (or bought to start next), and all of this customer's passes.
  const pass = user ? currentPass(passList, user.phone) : null;
  const myPasses = useMemo(() => (user ? passesOf(passList, user.phone) : []), [passList, user]);

  // Company credit left on a day, from the one ledger every channel writes to (the API charges it, not this app).
  const creditLeft = useCallback((day = todayKey()) => creditLeftFor(creditLedger, company, creditWho(user || {}), day), [creditLedger, company, user]);

  const qtyOf = useCallback(id => lines.filter(l => l.id === id).reduce((s, l) => s + l.qty, 0), [lines]);
  const roomFor = useCallback(id => left(byId(id)) - qtyOf(id), [qtyOf]);

  const addLine = useCallback((id, qty = 1, opts = null, unit = null, note = '') => {
    const have = lines.filter(l => l.id === id).reduce((s, l) => s + l.qty, 0);
    const added = Math.max(0, Math.min(qty, left(byId(id)) - have));
    if (!added) return 0;
    const key = id + (opts ? JSON.stringify(opts) : '') + note;
    setLines(ls => {
      const found = ls.find(l => l.key === key);
      if (found) return ls.map(l => l.key === key ? { ...l, qty: l.qty + added } : l);
      return [...ls, { key, id, qty: added, unit: unit ?? byId(id).price, opts, note }];
    });
    return added;
  }, [lines, setLines]);

  // Home screen +/-: works on the plain line of a dish (no options), else the last line of it.
  const changeQty = useCallback((id, delta) => {
    setLines(ls => {
      const have = ls.filter(l => l.id === id).reduce((s, l) => s + l.qty, 0);
      if (delta > 0 && have >= left(byId(id))) return ls;
      let idx = ls.findIndex(l => l.id === id && !l.opts && !l.note);
      if (idx < 0) idx = ls.map(l => l.id).lastIndexOf(id);
      if (idx < 0) return delta > 0 ? [...ls, { key: id, id, qty: 1, unit: byId(id).price, opts: null, note: '' }] : ls;
      return ls.map((l, i) => i === idx ? { ...l, qty: l.qty + delta } : l).filter(l => l.qty > 0);
    });
  }, [setLines]);

  // Cart +/-: works on exactly the line that was tapped.
  const changeLine = useCallback((key, delta) => {
    setLines(ls => {
      const line = ls.find(l => l.key === key);
      if (!line) return ls;
      const have = ls.filter(l => l.id === line.id).reduce((s, l) => s + l.qty, 0);
      if (delta > 0 && have >= left(byId(line.id))) return ls;
      return ls.map(l => l.key === key ? { ...l, qty: l.qty + delta } : l).filter(l => l.qty > 0);
    });
  }, [setLines]);

  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.qty * l.unit, 0);

  // Money for one order. Meal credit: only for company users, only in credit windows, never above what is left today.
  // Meal pass: after company credit, one meal per meal time per day, up to the meal's value.
  const totals = useCallback(({ useCredit = false, usePass = false, fee = 0, voucher = null, day = todayKey(), window = null } = {}) => {
    let discount = 0;
    const v = voucher && VOUCHERS[voucher.prize];
    if (v && v.kind === 'item') { const l = lines.find(x => x.id === v.item); if (l) discount = byId(v.item).price; }
    if (v && v.kind === 'pct') discount = Math.min(v.cap, Math.round(subtotal * v.pct / 100));
    const taxable = Math.max(0, subtotal - discount);
    const tax = Math.round(taxable * TAX_RATE);
    const total = taxable + tax + fee;
    const creditOk = !!company && (!window || creditWindows(company).includes(window));
    const companyPays = useCredit && creditOk ? Math.min(creditLeft(day), total) : 0;
    const cover = passCover(pass, { day, window, amount: total - companyPays });
    const passPays = usePass ? cover.amount : 0;
    return { subtotal, discount, tax, fee, total, company: companyPays, pass: passPays, passOk: cover.amount > 0, passWhy: cover.why, you: total - companyPays - passPays, creditOk };
  }, [subtotal, lines, company, creditLeft, pass]);

  const recordOrder = useCallback((o, voucherId, earned) => {
    setOrders(os => [o, ...os]);
    if (voucherId) setVouchers(vs => vs.map(v => v.id === voucherId ? { ...v, used: o.id } : v));
    setPoints(p => p + earned);
    setLines([]);
  }, [setOrders, setVouchers, setPoints, setLines]);

  const cancelOrder = useCallback(id => {
    const o = orders.find(x => x.id === id);
    if (!o || o.status === 'cancelled') return false;
    setOrders(os => os.map(x => x.id === id ? { ...x, status: 'cancelled', restored: true } : x));
    if (o.voucherId) setVouchers(vs => vs.map(v => v.id === o.voucherId ? { ...v, used: null } : v));
    setPoints(p => Math.max(0, p - (o.earned || 0)));
    return true;
  }, [orders, setOrders, setVouchers, setPoints]);

  // Demo only: does the kitchen's or runner's next step for this order on the shared board.
  // Orders the cafeteria cancelled: give back the reward and the points. (Company credit and pass meals come back
  // through the shared ledgers as soon as the ticket is cancelled, whichever app cancels it.)
  useEffect(() => {
    const gone = orders.filter(o => o.status === 'cancelled' && !o.restored);
    if (!gone.length) return;
    gone.forEach(o => {
      if (o.voucherId) setVouchers(vs => vs.map(v => v.id === o.voucherId ? { ...v, used: null } : v));
      setPoints(p => Math.max(0, p - (o.earned || 0)));
    });
    setOrders(os => os.map(o => gone.some(g => g.id === o.id) ? { ...o, restored: true } : o));
  }, [orders, setOrders, setVouchers, setPoints]);

  const advance = useCallback(id => writeBoard(b => {
    const t = b.tickets.find(x => x.no === id);
    const n = t && nextStatus(t);
    return n ? setStatus(id, n, { ...stampFor(n), ...(n === 'cooking' ? { acceptedAt: Date.now() - 46e3 } : {}) })(b) : b;
  }), []);

  const rateOrder = useCallback((id, n) => setOrders(os => os.map(o => o.id === id ? { ...o, rating: n } : o)), [setOrders]);

  const logout = useCallback(() => { setUser(null); setGroup(null); }, [setUser, setGroup]);

  const known = !!(user && KNOWN_CUSTOMERS[(user.phone || '').replace(/^\+91/, '')]);
  const orderedToday = orders.some(o => o.status !== 'cancelled' && o.day === todayKey());

  const value = useMemo(() => ({
    user, setUser, logout, company, allowance, creditLeft, known, pass, myPasses,
    place, setPlace, lines, setLines, addLine, changeQty, changeLine, qtyOf, roomFor, count, subtotal, totals,
    orders, setOrders, recordOrder, cancelOrder, advance, rateOrder, orderedToday,
    points, setPoints, lang, setLang, diet, setDiet, notify, setNotify,
    vouchers, setVouchers, spin, setSpin, catering, setCatering, tickets, setTickets, group, setGroup
  }), [user, setUser, logout, company, allowance, creditLeft, known, pass, myPasses, place, setPlace, lines, setLines, addLine, changeQty, changeLine, qtyOf, roomFor, count, subtotal, totals,
    orders, setOrders, recordOrder, cancelOrder, advance, rateOrder, orderedToday, points, setPoints, lang, setLang, diet, setDiet, notify, setNotify,
    vouchers, setVouchers, spin, setSpin, catering, setCatering, tickets, setTickets, group, setGroup]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);

// Menu filter that respects the food preferences saved in the profile.
export function useVisibleMenu() {
  const { diet } = useStore();
  return MENU.filter(m => (!diet.Veg || m.veg) && (!diet.Jain || !NOT_JAIN.includes(m.id)) && (!diet['No onion/garlic'] || !HAS_ONION_GARLIC.includes(m.id)));
}
