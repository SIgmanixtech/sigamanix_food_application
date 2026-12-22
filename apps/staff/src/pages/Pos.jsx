import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon, Plate, rupees, Modal, QrArt, CodeBoxes, Keypad, Field, Empty, usePersisted, useToast } from '@foodhub/ui';
import { MENU, CATEGORIES, TAX_RATE, byId, remaining, TABLES, KNOWN_CUSTOMERS, currentWindow, todayKey, currentPass, passCover, passLeft, companyForUser, creditWho, creditLeftFor, creditWindows } from '@foodhub/data';
import { api, useShared, releaseOrder } from '@foodhub/api';
import { useBoard, setStatus, addSold } from '../lib/board.js';
import { StaffBadge, ManagerPin, endSession } from '../lib/session.jsx';

const QUEUE_KEY = 'foodhub.pos.queue';
const readQueue = () => { try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch { return []; } };
const writeQueue = q => { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch { /* storage full or blocked */ } };
const PAYS = [['UPI', 'qr', 'UPI QR'], ['Cash', 'cash', 'Cash'], ['Card', 'card', 'Card'], ['Credit', 'building', 'Meal credit'], ['Pass', 'ticket', 'Meal pass']];
const OPENING_FLOAT = 2000;
const time = ts => new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/* ---------------- Payment ---------------- */
function PayModal({ total, pay, onDone, onClose }) {
  const [tendered, setTendered] = useState('');
  const [phone, setPhone] = useState('');
  const [emp, setEmp] = useState(null);
  const [empErr, setEmpErr] = useState('');
  const [restBy, setRestBy] = useState('UPI');
  const [creditLedger] = useShared('credit'); // the one company-credit ledger the app and group orders also use
  const [passes] = useShared('passes'); // the same passes the customer app and admin portal see
  const [found, setFound] = useState(null);
  const t = Number(tendered) || 0;
  const win = currentWindow();

  function lookupPass() {
    if (!/^[6-9]\d{9}$/.test(phone)) { setEmpErr('Enter the 10-digit mobile number'); return; }
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setEmpErr('The meal pass needs the network. Take another payment method.'); return; }
    const p = currentPass(passes, phone);
    if (!p) { setEmpErr('No meal pass on this number. They can buy one in the FoodHub app.'); return; }
    const c = passCover(p, { day: todayKey(), window: win?.id, amount: total });
    setFound({ pass: p, cover: c.amount, why: c.why }); setEmpErr('');
  }

  function lookup() {
    const k = KNOWN_CUSTOMERS[phone];
    // companyForUser also refuses a company that is switched off and an employee HR has paused.
    const c = k && companyForUser({ companyId: k.companyId, email: k.email });
    if (!/^[6-9]\d{9}$/.test(phone)) { setEmpErr('Enter the 10-digit mobile number'); return; }
    if (!c) { setEmpErr('No company meal credit on this number. Ask them to link their work e-mail in the app.'); return; }
    const wins = creditWindows(c);
    if (!win || !wins.includes(win.id)) { setEmpErr(`${c.name} credit works for ${wins.join(' and ').toLowerCase()} only.`); return; }
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setEmpErr('Meal credit needs the network. Take another payment method.'); return; }
    setEmp({ name: k.name, email: k.email, company: c }); setEmpErr('');
  }
  // Live balance: drops at once if the same person spends credit in the app while the cashier is waiting.
  const empLeft = emp ? creditLeftFor(creditLedger, emp.company, creditWho({ email: emp.email, phone }), todayKey()) : 0;

  if (pay === 'Cash') {
    const quick = [total, Math.ceil(total / 50) * 50, Math.ceil(total / 100) * 100, 500].filter((v, i, a) => a.indexOf(v) === i && v >= total);
    return (
      <Modal title={`Cash · ${rupees(total)}`} onClose={onClose} width={420}
        footer={<button className="btn btn-primary" style={{ height: 52, flex: 1 }} disabled={t < total} onClick={() => onDone({ method: 'Cash', cash: total, note: `Tendered ${rupees(t)} · change ${rupees(t - total)}` })}>{t < total ? 'Enter cash received' : `Give ${rupees(t - total)} change · done`}</button>}>
        <Field label="Cash received"><input className="input" inputMode="numeric" autoFocus value={tendered} onChange={e => setTendered(e.target.value.replace(/\D/g, '').slice(0, 5))} style={{ fontSize: 22, height: 56, fontWeight: 700 }} /></Field>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{quick.map(q => <button key={q} className="chip" onClick={() => setTendered(String(q))}>{q === total ? 'Exact' : rupees(q)}</button>)}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', font: '800 22px var(--display)', color: t >= total ? 'var(--veg)' : 'var(--muted)' }}><span>Change</span><span>{t >= total ? rupees(t - total) : '—'}</span></div>
      </Modal>
    );
  }
  if (pay === 'UPI' || pay === 'Card') {
    return (
      <Modal title={`${pay === 'UPI' ? 'UPI' : 'Card'} · ${rupees(total)}`} sub={pay === 'UPI' ? 'Turn the screen to the customer' : 'Tap, insert or swipe on the card machine'} onClose={onClose} width={400}
        footer={<><button className="btn" onClick={onClose}>Customer cancelled</button><button className="btn btn-primary" onClick={() => onDone({ method: pay, cash: 0, note: pay === 'UPI' ? 'UPI ref ' + Date.now().toString().slice(-8) : 'Card approved' })}>{pay === 'UPI' ? 'Payment received' : 'Card approved'}</button></>}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: 10 }}>
          {pay === 'UPI' ? <QrArt text={'upi://pay?am=' + total} size={200} /> : <Icon name="card" size={90} color="var(--green)" stroke={1.2} />}
          <span className="pulse small muted">Waiting for {pay === 'UPI' ? 'the UPI app' : 'the card machine'}…</span>
        </div>
        {api.isMock && <span className="tiny muted" style={{ textAlign: 'center' }}>Demo: in production this closes by itself when Razorpay confirms the payment.</span>}
      </Modal>
    );
  }
  // Meal pass: one meal off the pass, the rest paid another way
  if (pay === 'Pass') {
    const covered = found ? found.cover : 0, rest = total - covered;
    return (
      <Modal title={`Meal pass · ${rupees(total)}`} sub="Ask for the mobile number the pass is on" onClose={onClose} width={440}
        footer={found && <button className="btn btn-primary" style={{ height: 52, flex: 1 }} disabled={!covered} onClick={() => onDone({
          method: rest ? `Pass + ${restBy}` : 'Meal pass', cash: rest && restBy === 'Cash' ? rest : 0, cust: found.pass.name,
          note: `${found.pass.planName} ${rupees(covered)} for ${found.pass.name}${rest ? ` · ${restBy} ${rupees(rest)}` : ''}`,
          pass: { id: found.pass.id, amount: covered, window: win.id, day: todayKey() }
        })}>{!covered ? 'Pass cannot pay this bill' : rest ? `Collected ${rupees(rest)} by ${restBy} · done` : 'Charge to meal pass'}</button>}>
        <div style={{ display: 'flex', gap: 8 }}>
          <input className={'input' + (empErr ? ' bad' : '')} inputMode="numeric" autoFocus maxLength={10} value={phone} placeholder="98765 43210" aria-label="Mobile number" onChange={e => { setPhone(e.target.value.replace(/\D/g, '')); setFound(null); setEmpErr(''); }} onKeyDown={e => { if (e.key === 'Enter') lookupPass(); }} />
          <button className="btn btn-primary" onClick={lookupPass}>Find</button>
        </div>
        {empErr && <span className="fh-err">{empErr}</span>}
        {api.isMock && !found && <span className="tiny muted">Demo: 9000000002 (Kiran, Lunch Pass 20)</span>}
        {found && (
          <div className="card pop" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="item-row"><b>{found.pass.name} · {found.pass.planName}</b><span className={'tag ' + (covered ? 'good' : 'warn')}>{covered ? 'Valid' : 'Not today'}</span></div>
            <div className="item-row"><span className="muted">Meals left</span><b>{Object.keys(found.pass.slots).map(w => `${passLeft(found.pass, w)} ${w.toLowerCase()}`).join(' · ')}</b></div>
            {covered ? <div className="item-row"><span className="muted">Pass pays (one {win.id.toLowerCase()} meal)</span><b style={{ color: 'var(--veg)' }}>{rupees(covered)}</b></div>
              : <span className="small" style={{ color: 'var(--warn-fg)' }}>{found.why}</span>}
            {covered > 0 && rest > 0 && (
              <>
                <div className="item-row"><span className="muted">Collect the rest</span><b>{rupees(rest)}</b></div>
                <div className="seg">{['UPI', 'Cash', 'Card'].map(m => <button key={m} className={restBy === m ? 'on' : ''} onClick={() => setRestBy(m)}>{m}</button>)}</div>
              </>
            )}
          </div>
        )}
      </Modal>
    );
  }
  // Meal credit, with the rest paid another way
  const covered = emp ? Math.min(empLeft, total) : 0, rest = total - covered;
  return (
    <Modal title={`Meal credit · ${rupees(total)}`} sub="Ask for the employee's registered mobile number" onClose={onClose} width={440}
      footer={emp && <button className="btn btn-primary" style={{ height: 52, flex: 1 }} disabled={!covered} onClick={() => {
        onDone({
          method: rest ? `Credit + ${restBy}` : 'Meal credit', cash: rest && restBy === 'Cash' ? rest : 0, cust: emp.name,
          note: `${emp.company.name} ${rupees(covered)} for ${emp.name}${rest ? ` · ${restBy} ${rupees(rest)}` : ''}`,
          credit: { phone, email: emp.email, companyId: emp.company.id, amount: covered, window: win.id, day: todayKey() }
        });
      }}>{!covered ? 'No credit left today' : rest ? `Collected ${rupees(rest)} by ${restBy} · done` : 'Charge to meal credit'}</button>}>
      <div style={{ display: 'flex', gap: 8 }}>
        <input className={'input' + (empErr ? ' bad' : '')} inputMode="numeric" autoFocus maxLength={10} value={phone} placeholder="98765 43210" onChange={e => { setPhone(e.target.value.replace(/\D/g, '')); setEmp(null); setEmpErr(''); }} onKeyDown={e => { if (e.key === 'Enter') lookup(); }} />
        <button className="btn btn-primary" onClick={lookup}>Find</button>
      </div>
      {empErr && <span className="fh-err">{empErr}</span>}
      {api.isMock && !emp && <span className="tiny muted">Demo: 9876543210 (Sigmanix) or 9000000001 (Brightpath)</span>}
      {emp && (
        <div className="card pop" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="item-row"><b>{emp.name} · {emp.company.name}</b><span className="tag good">Verified</span></div>
          <div className="item-row"><span className="muted">Credit left today</span><b>{rupees(empLeft)}</b></div>
          <div className="item-row"><span className="muted">Credit pays</span><b style={{ color: 'var(--veg)' }}>{rupees(covered)}</b></div>
          {rest > 0 && (
            <>
              <div className="item-row"><span className="muted">Collect the rest</span><b>{rupees(rest)}</b></div>
              <div className="seg">{['UPI', 'Cash', 'Card'].map(m => <button key={m} className={restBy === m ? 'on' : ''} onClick={() => setRestBy(m)}>{m}</button>)}</div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ---------------- App order handover (pickup code check) ---------------- */
function Handover({ ticket, onDone, onClose }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  function key(k) {
    if (k === 'del') { setCode(c => c.slice(0, -1)); setErr(''); return; }
    if (k === 'clr') { setCode(''); setErr(''); return; }
    const next = (code + k).slice(0, 4); setCode(next);
    if (next.length < 4) return;
    if (next === ticket.code) onDone(); else { setErr('Code does not match. Do not hand over the bag.'); setCode(''); }
  }
  return (
    <Modal title={`Hand over #${ticket.no}`} sub={`${ticket.items.map(i => `${i[1]}× ${i[0]}`).join(', ')}`} onClose={onClose} width={380}>
      <span className="small muted" style={{ textAlign: 'center' }}>Ask for the 4-digit pickup code on the customer's phone.</span>
      <div className={err ? 'shake' : ''}><CodeBoxes value={code} error={!!err} /></div>
      <span style={{ textAlign: 'center', fontSize: 13, color: err ? 'var(--nonveg)' : 'var(--muted)' }}>{err || (api.isMock ? `Demo code: ${ticket.code}` : ' ')}</span>
      <Keypad onKey={key} />
    </Modal>
  );
}

export default function Pos({ staff }) {
  const nav = useNavigate();
  const toast = useToast();
  const [board, update] = useBoard();
  const [tab, setTab] = useState('POS');
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [bill, setBill] = useState({});
  const [type, setType] = useState('Takeaway');
  const [table, setTable] = useState('');
  const [pay, setPay] = useState('UPI');
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(null);
  const [bills, setBills] = usePersisted('foodhub.pos.bills', []);
  const [shift, setShift] = usePersisted('foodhub.pos.shift', null);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [queued, setQueued] = useState(readQueue().length);
  const [voiding, setVoiding] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [mgr, setMgr] = useState(null);
  const [handover, setHandover] = useState(null);
  const [counted, setCounted] = useState('');
  const [billOpen, setBillOpen] = useState(false); // phones: the bill opens as a sheet

  // A shift belongs to the person signed in. A new cashier starts a new drawer count.
  useEffect(() => { if (!shift || shift.staff !== staff.name) setShift({ staff: staff.name, since: Date.now(), float: OPENING_FLOAT }); }, [staff.name]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const up = async () => {
      setOnline(true);
      const qd = readQueue();
      for (const o of qd) { try { await api.placeOrder(o); } catch { return; } }
      writeQueue([]); setQueued(0);
    };
    const down = () => setOnline(false);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);

  const soldOut = id => board.soldOut.includes(id) || remaining(byId(id)) <= 0;
  const ids = Object.keys(bill);
  const sub = ids.reduce((s, id) => s + byId(id).price * bill[id], 0);
  const tax = Math.round(sub * TAX_RATE);
  const total = sub + tax;
  const billNo = 'C-' + board.nextBill;
  const setQ_ = (id, d) => {
    setPaid(null);
    setBill(b => {
      const cur = b[id] || 0;
      if (d > 0 && (soldOut(id) || cur + d > remaining(byId(id)))) { toast(`Only ${remaining(byId(id))} ${byId(id).name} left`, 'bad'); return b; }
      const n = Math.max(0, cur + d); const c = { ...b }; if (n) c[id] = n; else delete c[id]; return c;
    });
  };
  const mine = bills.filter(b => shift && b.at >= shift.since);
  const cashIn = mine.filter(b => b.status === 'paid').reduce((s, b) => s + b.cash, 0);
  const expected = (shift?.float || OPENING_FLOAT) + cashIn;
  const readyPickups = board.tickets.filter(t => t.status === 'ready' && (t.type === 'Pickup' || t.type === 'Counter'));
  const busyTables = useMemo(() => Object.fromEntries(board.tickets.filter(t => t.type.startsWith('Dine') && ['new', 'cooking', 'ready'].includes(t.status)).map(t => [t.type.split(' · ')[1], t])), [board.tickets]);

  function startCharge() {
    if (!ids.length) return;
    if (type === 'Dine-in' && !table) { toast('Pick the table for this dine-in bill', 'bad'); setTab('Tables'); return; }
    setPaying(true);
  }

  async function finish(p) {
    // Pass or credit is charged first: if it was used elsewhere a moment ago, nothing is billed and the cashier picks another way.
    try {
      if (p.pass) await api.usePassAtCounter(p.pass.id, { order: billNo, day: p.pass.day, window: p.pass.window, amount: p.pass.amount });
      if (p.credit) await api.useCreditAtCounter({ ...p.credit, order: billNo });
    } catch (e) { releaseOrder(billNo); toast(e.message, 'bad'); return; } // no bill: undo a pass meal taken before credit failed
    setPaying(false);
    const no = billNo;
    const items = ids.map(id => [byId(id).name, bill[id], byId(id).station, '', '']);
    const order = { no, channel: 'POS', type, pay: p.method, items: ids.map(id => [id, bill[id]]), total };
    const rec = { no, at: Date.now(), items: ids.map(id => [byId(id).name, bill[id], byId(id).price]), sub, tax, total, type: type === 'Dine-in' ? `Dine-in · ${table}` : type, pay: p.method, note: p.note, cash: p.cash, staff: staff.name, status: 'paid' };
    setBills(b => [rec, ...b]);
    update(b => ({ ...b, nextBill: b.nextBill + 1, tickets: [...b.tickets, { no, type: type === 'Dine-in' ? `Dine-in · ${table.replace('Table ', 'T')}` : type === 'Takeaway' ? 'Counter' : 'Pickup', channel: 'POS', items, allergy: '', createdAt: Date.now(), acceptedAt: Date.now(), status: 'cooking', code: '', cust: p.cust || (type === 'Dine-in' ? table : 'Walk-in'), total, pay: `${p.method} ${rupees(total)}`, refunded: 0, history: [`Billed by ${staff.name}`], runner: null }] }));
    addSold(ids.map(id => [id, bill[id]]));
    if (online) { try { await api.placeOrder(order); } catch { writeQueue([...readQueue(), order]); setQueued(readQueue().length); } }
    else { writeQueue([...readQueue(), order]); setQueued(readQueue().length); }
    setPaid(rec);
    toast(`${no} paid · KOT sent to kitchen`);
  }

  function newBill() { setBill({}); setPaid(null); setTable(''); setType('Takeaway'); }

  function search(e) {
    e.preventDefault();
    const m = q.trim().toUpperCase().replace(/^#/, '');
    if (/^(FH-?)?\d{4}$/.test(m)) {
      const no = m.startsWith('FH') ? m.replace(/^FH-?/, 'FH-') : 'FH-' + m;
      const t = board.tickets.find(x => x.no === no);
      if (!t) toast(`No order ${no} on the board`, 'bad');
      else if (['new', 'cooking'].includes(t.status)) toast(`${no} is still cooking`, 'info');
      else if (t.status === 'cancelled') toast(`${no} was cancelled`, 'bad');
      else if (t.status !== 'ready' || t.type !== 'Pickup') toast(`${no} is ${t.type.startsWith('Desk') ? 'a desk delivery' : t.status}`, 'info');
      else setHandover(t);
      setQ('');
    }
  }

  function doVoid(managerName) {
    const b = voiding;
    setBills(bs => bs.map(x => x.no === b.no ? { ...x, status: 'void', voidBy: managerName, voidReason: voidReason.trim(), cash: 0 } : x));
    update(bd => ({ ...bd, tickets: bd.tickets.map(t => (t.no === b.no && !['collected', 'served', 'cancelled'].includes(t.status) ? { ...t, status: 'cancelled', refunded: t.total, history: [...(t.history || []), `Voided by ${managerName}: ${voidReason.trim()}`] } : t)) }));
    addSold(b.items.map(([n, q]) => [(MENU.find(m => m.name === n) || {}).id, q]).filter(x => x[0]), -1);
    releaseOrder(b.no); // a voided bill gives back its pass meal and company credit
    toast(`${b.no} voided by ${managerName}${b.cash ? ` · return ${rupees(b.cash)} cash` : ''}`, 'info');
    setVoiding(null); setMgr(null); setVoidReason('');
  }

  function endShift(managerName) {
    setBills(bs => bs);
    setShift(null);
    endSession();
    toast(`Shift closed${managerName ? ` · difference approved by ${managerName}` : ''}`);
    nav('/');
  }
  const diff = counted === '' ? null : Number(counted) - expected;

  return (
    <div className="pos-root" style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--cream)' }}>
      {(!online || queued > 0) && <div className="offline"><Icon name="wifiOff" size={16} />{online ? `Sending ${queued} saved bills…` : `Offline. Bills are saved on this tablet (${queued}) and sent when Wi-Fi is back.`}</div>}
      <div className="pos-body" style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <nav className="pos-nav" style={{ width: 84, flex: 'none', background: 'var(--green)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '18px 0' }} aria-label="Staff menu">
          <span className="pos-logo" style={{ font: '800 22px var(--display)', color: 'var(--saffron)', marginBottom: 12 }}>FH</span>
          {[['POS', 'cash'], ['Orders', 'receipt'], ['Tables', 'dine'], ['Shift', 'clock']].map(([l, ic]) => {
            const on = tab === l;
            const badge = l === 'Orders' ? readyPickups.length : 0;
            return <button key={l} aria-label={l} aria-pressed={on} onClick={() => setTab(l)} style={{ position: 'relative', width: 60, height: 60, borderRadius: 16, border: 0, background: on ? 'var(--saffron)' : 'transparent', color: on ? 'var(--ink)' : '#C9D8CF', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: 10, fontWeight: 600 }}><Icon name={ic} size={22} stroke={1.9} />{l}{badge > 0 && <span style={{ position: 'absolute', top: 4, right: 6, minWidth: 18, height: 18, borderRadius: 9, background: 'var(--coral)', color: '#fff', fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{badge}</span>}</button>;
          })}
        </nav>

        <section className="pos-main" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, padding: '20px 22px', gap: 16, overflowY: tab === 'POS' ? 'hidden' : 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <h1 className="h1" style={{ fontSize: 26 }}>{tab === 'POS' ? 'Counter 1' : tab === 'Orders' ? "Today's bills" : tab === 'Tables' ? 'Tables' : 'Shift'}</h1>
            <span className="small muted pos-sub">{staff.name} · since {shift ? time(shift.since) : '—'} · Cash in drawer {rupees(expected)}</span>
            <span className="pos-tools" style={{ marginLeft: 'auto', display: 'flex', gap: 12, alignItems: 'center' }}>
              {tab === 'POS' && (
                <form className="pos-search" onSubmit={search} style={{ display: 'flex', alignItems: 'center', gap: 8, height: 44, padding: '0 14px', borderRadius: 22, background: '#fff', border: '1px solid var(--line-2)', width: 280 }}>
                  <Icon name="search" size={18} color="var(--muted)" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search, or type app order no." aria-label="Search menu or app order number" style={{ border: 0, outline: 0, background: 'none', flex: 1, minWidth: 0, fontSize: 14 }} />
                </form>
              )}
              <StaffBadge staff={staff} dark={false} />
            </span>
          </div>

          {tab === 'POS' && (
            <>
              {readyPickups.length > 0 && (
                <div className="noscroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', alignItems: 'center' }}>
                  <span className="small" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>Ready to hand over:</span>
                  {readyPickups.map(t => <button key={t.no} className="chip" style={{ background: 'var(--saffron-soft)', borderColor: 'var(--saffron-line)' }} onClick={() => (t.type === 'Pickup' ? setHandover(t) : update(setStatus(t.no, 'collected', { collectedAt: Date.now() })))}>{t.no}{t.type === 'Counter' ? ' · done' : ''}</button>)}
                </div>
              )}
              <div className="noscroll" style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>{CATEGORIES.map(c => <button key={c} className={'chip' + (c === cat ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>)}</div>
              <div className="pos-grid noscroll" style={{ flex: 1, overflowY: 'auto' }}>
                {MENU.filter(m => (cat === 'All' || m.cat === cat) && m.name.toLowerCase().includes(q.trim().toLowerCase())).map(m => {
                  const out = soldOut(m.id), qn = bill[m.id] || 0;
                  return (
                    <button key={m.id} className={'tile lift' + (qn ? ' in' : '')} style={{ opacity: out ? .45 : 1 }} disabled={out} onClick={() => setQ_(m.id, 1)}>
                      <span style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}><Plate c1={m.c1} c2={m.c2} size={40} />{qn > 0 && <span className="pop" style={{ minWidth: 28, height: 28, borderRadius: 14, background: 'var(--green)', color: 'var(--saffron)', fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{qn}</span>}</span>
                      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ font: '700 15px var(--display)' }}>{m.name}</b><span className="small muted">{rupees(m.price)} · {out ? 'Sold out' : `${remaining(m) - qn} left`}</span></span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'Orders' && (
            <div className="card" style={{ padding: 0 }}>
              {!mine.length ? <Empty icon="receipt" title="No bills this shift yet" /> : (
                <table className="table">
                  <thead><tr><th scope="col">Bill</th><th scope="col">Time</th><th scope="col">Items</th><th scope="col">Type</th><th scope="col">Paid by</th><th scope="col" style={{ textAlign: 'right' }}>Total</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>{mine.map(b => (
                    <tr key={b.no} style={{ opacity: b.status === 'void' ? .55 : 1 }}>
                      <th scope="row">{b.no}</th><td className="muted">{time(b.at)}</td><td className="small">{b.items.map(i => `${i[1]}× ${i[0]}`).join(', ')}</td><td className="small">{b.type}</td>
                      <td className="small">{b.pay}<br /><span className="tiny muted">{b.note}</span></td>
                      <td style={{ textAlign: 'right', fontWeight: 700, textDecoration: b.status === 'void' ? 'line-through' : 'none' }}>{rupees(b.total)}</td>
                      <td>{b.status === 'void' ? <span className="tag bad" title={b.voidReason}>Void · {b.voidBy}</span> : <button className="btn" style={{ height: 34, fontSize: 12, color: 'var(--nonveg)' }} onClick={() => setVoiding(b)}>Void</button>}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'Tables' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
              {TABLES.map(tb => {
                const t = busyTables['T' + tb.label.replace('Table ', '')];
                return (
                  <button key={tb.id} className="card lift" onClick={() => { if (t && t.status === 'ready') { update(setStatus(t.no, 'served', { doneAt: Date.now() })); toast(`#${t.no} served at ${tb.label}`); return; } if (t) { toast(`${tb.label}: #${t.no} is still cooking`, 'info'); return; } setTable(tb.label); setType('Dine-in'); setTab('POS'); }}
                    style={{ height: 120, textAlign: 'left', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderColor: table === tb.label ? 'var(--green)' : t ? 'var(--saffron-line)' : 'var(--line)', background: t ? 'var(--saffron-soft)' : '#fff' }}>
                    <span style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}><b style={{ font: '800 20px var(--display)' }}>{tb.label}</b><span className="tiny muted">{tb.seats} seats</span></span>
                    <span className={'tag ' + (t ? (t.status === 'ready' ? 'good' : 'warn') : 'plain')}>{t ? `#${t.no} · ${t.status === 'ready' ? 'ready · tap when served' : t.status === 'new' ? 'new order' : 'cooking'}` : 'Free · start bill'}</span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'Shift' && shift && (
            <div className="row" style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <div className="card" style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h2 className="h2">Shift summary</h2>
                <div className="item-row"><span className="muted">Cashier</span><b>{staff.name}</b></div>
                <div className="item-row"><span className="muted">Started</span><b>{time(shift.since)}</b></div>
                <div className="item-row"><span className="muted">Bills</span><b>{mine.filter(b => b.status === 'paid').length} paid · {mine.filter(b => b.status === 'void').length} void</b></div>
                {[['UPI', 'UPI'], ['Cash', 'Cash'], ['Card', 'Card'], ['Credit', 'Meal credit'], ['Pass', 'Meal pass']].map(([m, label]) => <div key={m} className="item-row"><span className="muted">{label} sales</span><b>{rupees(mine.filter(b => b.status === 'paid' && (b.pay.startsWith(m) || b.pay === label)).reduce((s, b) => s + b.total, 0))}</b></div>)}
                <div className="item-row" style={{ borderTop: '1px solid var(--line)', paddingTop: 8, font: '800 18px var(--display)' }}><span>Total sales</span><span>{rupees(mine.filter(b => b.status === 'paid').reduce((s, b) => s + b.total, 0))}</span></div>
              </div>
              <div className="card" style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 className="h2">Close the drawer</h2>
                <div className="item-row"><span className="muted">Opening float</span><b>{rupees(shift.float)}</b></div>
                <div className="item-row"><span className="muted">Cash taken</span><b>{rupees(cashIn)}</b></div>
                <div className="item-row" style={{ font: '700 16px var(--display)' }}><span>Expected in drawer</span><span>{rupees(expected)}</span></div>
                <Field label="Cash counted"><input className="input" inputMode="numeric" value={counted} onChange={e => setCounted(e.target.value.replace(/\D/g, ''))} style={{ fontSize: 20, fontWeight: 700 }} /></Field>
                {diff !== null && <div className={'notice ' + (diff === 0 ? 'good' : Math.abs(diff) <= 50 ? 'warn' : 'bad')}><Icon name={diff === 0 ? 'check' : 'alert'} size={16} /><span>{diff === 0 ? 'Drawer matches.' : `${diff > 0 ? 'Extra' : 'Short by'} ${rupees(Math.abs(diff))}.${Math.abs(diff) > 50 ? ' A manager must approve before closing.' : ''}`}</span></div>}
                <button className="btn btn-primary btn-block" disabled={counted === ''} onClick={() => (Math.abs(diff) > 50 ? setMgr('shift') : endShift())}>Close drawer and end shift</button>
              </div>
            </div>
          )}
        </section>

        {tab === 'POS' && ids.length > 0 && !billOpen && (
          <button className="pos-billbar" onClick={() => setBillOpen(true)}>
            <span><b>{ids.reduce((s, id) => s + bill[id], 0)}</b> items · Bill {billNo}</span><span>View bill · {rupees(total)}</span>
          </button>
        )}
        {tab === 'POS' && (
          <aside className={'pos-bill' + (billOpen ? ' open' : '')} style={{ width: 390, flex: 'none', background: '#fff', borderLeft: '1px solid var(--line)', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '20px 20px 12px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><button className="pos-bill-close" aria-label="Back to menu" onClick={() => setBillOpen(false)}><Icon name="back" size={18} /></button><b style={{ font: '800 22px var(--display)' }}>Bill {paid ? paid.no : billNo}</b></span>{!paid && <button className="btn" style={{ border: 0, color: 'var(--nonveg)', height: 36 }} disabled={!ids.length} onClick={newBill}>Clear</button>}</div>
              <div className="seg">{['Takeaway', 'Dine-in', 'Counter pickup'].map(t => <button key={t} className={t === type ? 'on' : ''} disabled={!!paid} onClick={() => { setType(t); if (t !== 'Dine-in') setTable(''); }}>{t}</button>)}</div>
              {type === 'Dine-in' && <button className="btn" style={{ height: 36, fontSize: 13 }} onClick={() => setTab('Tables')}><Icon name="dine" size={16} />{table || 'Pick a table'}</button>}
            </div>
            <div className="noscroll" style={{ flex: 1, overflowY: 'auto', padding: '0 20px' }}>
              {!ids.length && <p className="muted" style={{ textAlign: 'center', margin: '40px 0' }}>Tap items to start a bill</p>}
              {ids.map(id => (
                <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '1px solid var(--cream-2)' }}>
                  <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 15 }}>{byId(id).name}</b><span className="tiny muted">{rupees(byId(id).price)} each</span></span>
                  <span className="stepper" style={{ height: 36, borderColor: 'var(--line-2)', opacity: paid ? .5 : 1 }}><button disabled={!!paid} onClick={() => setQ_(id, -1)} aria-label="Remove one" style={{ height: 32 }}>−</button><span>{bill[id]}</span><button disabled={!!paid} onClick={() => setQ_(id, 1)} aria-label="Add one" style={{ height: 32 }}>+</button></span>
                  <b style={{ width: 56, textAlign: 'right' }}>{rupees(byId(id).price * bill[id])}</b>
                </div>
              ))}
            </div>
            <div style={{ padding: '14px 20px 20px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }} className="muted"><span>Subtotal</span><span>{rupees(sub)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }} className="muted"><span>Taxes</span><span>{rupees(tax)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', font: '800 22px var(--display)' }}><span>Total</span><span>{rupees(total)}</span></div>
              {!paid && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(64px, 1fr))', gap: 6 }}>
                {PAYS.map(([k, ic, l]) => <button key={k} onClick={() => setPay(k)} aria-pressed={pay === k} style={{ height: 56, borderRadius: 12, border: `1.5px solid ${pay === k ? 'var(--saffron-line)' : 'var(--line)'}`, background: pay === k ? 'var(--saffron-soft)' : '#fff', fontSize: 12, fontWeight: 600, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 }}><Icon name={ic} size={20} color="var(--green)" stroke={1.9} />{l}</button>)}
              </div>}
              {paid
                ? <div className="pop" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="notice good"><Icon name="check" size={16} /><span>Paid by {paid.pay} · KOT sent to kitchen<br /><span className="tiny">{paid.note}</span></span></div>
                    <div style={{ display: 'flex', gap: 8 }}><button className="btn" style={{ flex: 1, height: 56, borderRadius: 28 }} onClick={() => window.print()}><Icon name="print" size={18} />Receipt</button><button className="btn btn-primary" style={{ flex: 2, height: 56, borderRadius: 28 }} onClick={newBill}>New bill</button></div>
                  </div>
                : <button className="btn btn-primary" style={{ height: 60, borderRadius: 30, fontSize: 17 }} disabled={!ids.length} onClick={startCharge}>Charge {rupees(total)} · {PAYS.find(p => p[0] === pay)[2]}</button>}
            </div>
          </aside>
        )}
      </div>

      {paying && <PayModal total={total} pay={pay} onClose={() => setPaying(false)} onDone={finish} />}
      {handover && <Handover ticket={handover} onClose={() => setHandover(null)} onDone={() => { update(setStatus(handover.no, 'collected', { collectedAt: Date.now() })); toast(`#${handover.no} handed over`); setHandover(null); }} />}
      {voiding && !mgr && (
        <Modal title={`Void ${voiding.no}?`} sub={`${rupees(voiding.total)} · ${voiding.pay}`} onClose={() => setVoiding(null)}
          footer={<><button className="btn" onClick={() => setVoiding(null)}>Keep bill</button><button className="btn btn-primary" style={{ background: 'var(--nonveg)', borderColor: 'var(--nonveg)' }} disabled={voidReason.trim().length < 4} onClick={() => setMgr('void')}>Continue</button></>}>
          <Field label="Reason" hint="Saved with the bill for the admin's audit"><input className="input" autoFocus value={voidReason} onChange={e => setVoidReason(e.target.value)} placeholder="e.g. Customer changed their mind" /></Field>
          {voiding.pay !== 'Cash' && <div className="notice warn"><Icon name="info" size={16} /><span>{voiding.pay} refunds go back automatically in 3–5 days.</span></div>}
        </Modal>
      )}
      {mgr === 'void' && <ManagerPin title={`Approve void of ${voiding.no}`} staff={staff} onClose={() => setMgr(null)} onOk={doVoid} />}
      {mgr === 'shift' && <ManagerPin title="Approve drawer difference" sub={`Drawer is off by ${rupees(Math.abs(diff))}`} staff={staff} onClose={() => setMgr(null)} onOk={endShift} />}
    </div>
  );
}
