import React, { useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Icon, rupees, Modal, useToast } from '@foodhub/ui';
import { byId, OPTIONS, TABLES, floorRunSlots, currentWindow, fmtMins, todayKey, tomorrowKey, CREDIT_WINDOWS, dishName, remaining, LIVE } from '@foodhub/data';
import { api, useBoard } from '@foodhub/api';
import { useStore, VOUCHERS, PAY_METHODS } from '../store.jsx';
import { TopBar, Line } from '../components.jsx';

const MODES = [['desk', 'desk', 'To my desk'], ['pickup', 'bag', 'Pickup'], ['dine', 'dine', 'Dine-in']];
const EXPRESS_FEE = 20;

export default function Cart() {
  const nav = useNavigate();
  const toast = useToast();
  const { lines, changeLine, totals, place, user, company, creditLeft, recordOrder, vouchers, lang, pass } = useStore();
  const now = new Date();
  const openNow = !!currentWindow(now);
  const deskOn = LIVE.toggles.desk !== false;
  const deskOk = !!user && place.kind !== 'table' && deskOn;
  const [board] = useBoard();
  const [mode, setMode] = useState(place.kind === 'table' && openNow ? 'dine' : deskOk ? 'desk' : 'pickup');
  const [slot, setSlot] = useState(0);
  const [table, setTable] = useState(place.kind === 'table' ? place.label : '');
  const [credit, setCredit] = useState(!!company);
  const [usePass, setUsePass] = useState(true);
  const [voucherId, setVoucherId] = useState(null);
  const [payWith, setPayWith] = useState('gpay');
  const [picker, setPicker] = useState(false);
  const [swipe, setSwipe] = useState(0);
  const [paying, setPaying] = useState(false);
  const busy = useRef(false); // stops a second order while the first is still being placed

  // Slots for each mode, worked out from the clock and opening hours.
  const runs = floorRunSlots(now, 3);
  const sets = {
    desk: { title: 'Floor run', where: `${place.label} · ${place.where}`, list: [
      ...runs.map((r, i) => ({ key: 'r' + r.at, at: r.at, tomorrow: r.tomorrow, win: r.window, top: fmtMins(r.at).replace(/ (AM|PM)$/, ''), sub: r.tomorrow ? 'Tomorrow' : i === 0 ? 'Next run' : 'Floor run' })),
      ...(openNow && LIVE.toggles.express !== false ? [{ key: 'express', at: null, express: true, win: currentWindow(now).id, top: 'Express', sub: `+₹${EXPRESS_FEE} · 10 min` }] : [])
    ] },
    pickup: { title: 'Ready at counter', where: 'Counter 2', list: [
      ...(openNow ? [{ key: 'asap', at: null, win: currentWindow(now).id, top: 'ASAP', sub: '~12 min' }] : []),
      ...runs.slice(0, openNow ? 2 : 3).map(r => ({ key: 'p' + r.at, at: r.at, tomorrow: r.tomorrow, win: r.window, top: fmtMins(r.at).replace(/ (AM|PM)$/, ''), sub: r.tomorrow ? 'Tomorrow' : 'No queue' }))
    ] },
    dine: { title: 'Your table', where: openNow ? 'Food comes to the table' : 'Dine-in opens with the kitchen', list: openNow ? [{ key: 'now', at: null, win: currentWindow(now).id, top: 'Now', sub: 'Served hot' }] : [] }
  };
  // Each slot takes a limited number of orders (admin setting), so the kitchen is not swamped.
  const labelOf = s => (s.express ? 'Express' : s.at ? (s.tomorrow ? 'Tomorrow ' : '') + fmtMins(s.at) : s.top);
  const load = label => board.tickets.filter(x => x.slot === label && !['cancelled', 'delivered', 'collected', 'served', 'shelf'].includes(x.status)).length;
  Object.values(sets).forEach(x => x.list.forEach(s => { s.full = !!s.at && load(labelOf(s)) >= (LIVE.maxPer15 || 40); }));
  const set = sets[mode];
  const open = set.list.filter(s => !s.full);
  const pick = set.list[Math.min(slot, set.list.length - 1)]?.full ? open[0] : set.list[Math.min(slot, set.list.length - 1)];
  const fee = pick?.express ? EXPRESS_FEE : 0;
  const day = pick?.tomorrow ? tomorrowKey() : todayKey();
  const usable = vouchers.filter(v => !v.used && ['item', 'pct', 'points'].includes(VOUCHERS[v.prize]?.kind));
  const voucher = usable.find(v => v.id === voucherId) || null;
  const t = totals({ useCredit: credit, usePass, fee, voucher, day, window: pick?.win });
  const coPct = t.total ? Math.round(t.company / t.total * 100) : 0;
  const covered = [t.company && `${company.name} meal credit`, t.pass && 'your meal pass'].filter(Boolean).join(' and ');
  const left = creditLeft(day);
  const itemVoucherMissing = voucher && VOUCHERS[voucher.prize].kind === 'item' && !lines.some(l => l.id === VOUCHERS[voucher.prize].item);
  const blocker = !user && LIVE.toggles.guest === false ? 'Guest ordering is switched off here. Log in with your mobile number to order.'
    : !pick ? (mode === 'dine' ? 'Dine-in is closed right now. Choose pickup or desk delivery.' : 'No slots left today.')
    : mode === 'dine' && !table ? 'Pick your table, or scan the QR on it.'
      : mode === 'desk' && !user ? 'Log in to get food at your desk.'
        : '';

  async function pay() {
    if (busy.current || blocker) return;
    busy.current = true; setPaying(true);
    try {
      const oversold = lines.find(l => lines.filter(x => x.id === l.id).reduce((s, x) => s + x.qty, 0) > remaining(byId(l.id)));
      if (oversold) throw new Error(`${byId(oversold.id).name} just sold out. Remove it to continue.`);
      const where = mode === 'desk' ? place.label + ' · ' + place.where : mode === 'dine' ? table : 'Counter 2';
      const slotLabel = pick.express ? 'Express' : pick.at ? (pick.tomorrow ? 'Tomorrow ' : '') + fmtMins(pick.at) : pick.top;
      const payLabel = [t.company ? `Company credit ${rupees(t.company)}` : '', t.pass ? `Meal pass ${rupees(t.pass)}` : '', t.you ? `${PAY_METHODS.find(p => p[0] === payWith)[1]} ${rupees(t.you)}` : ''].filter(Boolean).join(' · ');
      const order = await api.placeOrder({ items: lines, mode, slot: pick.key, slotLabel, place: where, placeObj: place, useCredit: credit, creditAmount: t.company, phone: user?.phone, email: user?.email, companyId: user?.companyId, passId: t.pass ? pass.id : null, passAmount: t.pass, day, window: pick.win, total: t.total, payWith, pay: payLabel, cust: user ? `${user.name}${company ? ' · ' + company.name.split(' ')[0] : ''}` : 'Guest' });
      const earned = Math.floor(t.you / 10) * (voucher && VOUCHERS[voucher.prize].kind === 'points' ? 2 : 1);
      recordOrder({
        id: order.id, code: order.code, lines, mode, where, slotLabel: pick.express ? 'Express' : pick.at ? (pick.tomorrow ? 'Tomorrow ' : '') + fmtMins(pick.at) : pick.top,
        subtotal: t.subtotal, discount: t.discount, tax: t.tax, fee: t.fee, total: t.total, company: t.company, you: t.you, companyName: t.company ? company.name : null,
        pass: t.pass, passId: t.pass ? pass.id : null, passName: t.pass ? pass.planName : null,
        payWith: t.you > 0 ? PAY_METHODS.find(p => p[0] === payWith)[1] : [t.company && 'Meal credit', t.pass && 'Meal pass'].filter(Boolean).join(' + '), voucherId: voucher?.id || null, voucherLabel: voucher ? voucher.prize : null, earned,
        at: Date.now(), day, stage: 0, status: 'active', eta: Math.max(...lines.map(l => byId(l.id).time)) + (mode === 'desk' && !pick.express ? 10 : 2)
      }, voucher?.id, earned);
      nav('/track/' + order.id, { replace: true });
    } catch (e) {
      toast(e.message || 'Payment did not go through. You were not charged.', 'bad');
      busy.current = false; setPaying(false); setSwipe(0);
    }
  }

  if (!lines.length) {
    return (
      <div className="screen">
        <TopBar title="Your order" />
        <div className="pad" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, textAlign: 'center' }}>
          <Icon name="bag" size={48} color="var(--muted)" stroke={1.5} />
          <h2 className="h2">Your cart is empty</h2>
          <p className="muted" style={{ margin: 0 }}>Add a dish from the menu to start an order.</p>
          <Link to="/home" className="btn btn-primary">Browse the menu</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="screen wide">
      <TopBar title="Your order" />
      <div className="cart-layout" style={{ padding: '8px 16px 24px', flex: 1 }}>
        <div className="cart-main">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
          {MODES.map(([k, icon, label]) => {
            const lockedDesk = k === 'desk' && (!user || !deskOn);
            return (
              <button key={k} onClick={() => { if (lockedDesk) { toast(!deskOn ? 'Desk delivery is paused by the cafeteria right now' : 'Log in to get food delivered to your desk', 'info'); return; } setMode(k); setSlot(0); }} aria-pressed={k === mode}
                style={{ height: 88, borderRadius: 18, border: `1.5px solid ${k === mode ? 'var(--green)' : 'var(--line)'}`, background: k === mode ? 'var(--green)' : '#fff', color: k === mode ? '#fff' : 'var(--ink)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, fontWeight: 600, fontSize: 14, opacity: lockedDesk ? .5 : 1, position: 'relative' }}>
                {lockedDesk && <Icon name="lock" size={13} style={{ position: 'absolute', top: 8, right: 8 }} />}
                <Icon name={icon} size={26} stroke={1.8} />{label}
              </button>
            );
          })}
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><b style={{ font: '700 16px var(--display)' }}>{set.title}</b><span className="tiny muted" style={{ textAlign: 'right' }}>{set.where}</span></div>
          {mode === 'dine' && openNow && (
            <select className="input" value={table} onChange={e => setTable(e.target.value)} aria-label="Your table">
              <option value="">Choose your table…</option>
              {TABLES.map(x => <option key={x.id}>{x.label}</option>)}
            </select>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {set.list.map((s, i) => <button key={s.key} className={'pick' + (s === pick ? ' on' : '')} disabled={s.full} style={s.full ? { opacity: .45 } : undefined} onClick={() => setSlot(i)}><b>{s.top}</b><span style={{ fontSize: 11, opacity: .8 }}>{s.full ? 'Full' : s.sub}</span></button>)}
          </div>
          {!openNow && mode !== 'dine' && pick && <div className="notice warn"><Icon name="clock" size={16} /><span>The kitchen is closed now. This is a pre-order for {pick.tomorrow ? 'tomorrow' : 'later today'}; we start cooking just before your slot.</span></div>}
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {lines.map(l => {
            const d = byId(l.id);
            const opt = l.opts ? [l.opts.spice, l.opts.size === 'large' ? 'Large' : null, ...(l.opts.addons || []).map(a => OPTIONS.addons.find(x => x.id === a)?.label || a)].filter(Boolean).join(' · ') : '';
            return (
              <div key={l.key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{dishName(d, lang)}</span>
                  {(opt || l.note) && <span className="tiny muted">{[opt, l.note && `“${l.note}”`].filter(Boolean).join(' · ')}</span>}
                </span>
                <span className="stepper" style={{ height: 34 }}><button aria-label="Remove one" onClick={() => changeLine(l.key, -1)} style={{ height: 30 }}>−</button><span>{l.qty}</span><button aria-label="Add one" onClick={() => changeLine(l.key, 1)} style={{ height: 30 }}>+</button></span>
                <span style={{ width: 56, textAlign: 'right', fontWeight: 600 }}>{rupees(l.qty * l.unit)}</span>
              </div>
            );
          })}
          {t.discount > 0 && <Line label={`Reward · ${voucher.prize}`} value={'−' + rupees(t.discount)} tone="var(--veg)" />}
          <Line label="Taxes" value={rupees(t.tax)} />
          {fee > 0 && <Line label="Express delivery" value={rupees(fee)} />}
          <div style={{ height: 1, background: 'var(--line)' }} />
          <Line label="Total" value={rupees(t.total)} strong />
          {(t.company > 0 || t.pass > 0) && <div className="mobile-only"><Line label="You pay" value={rupees(t.you)} strong /></div>}
        </div>
        </div>

        <div className="cart-aside">
        <div className="card desk-only" style={{ flexDirection: 'column', gap: 8 }}>
          <b style={{ font: '700 16px var(--display)' }}>Bill summary</b>
          <Line label="Items" value={rupees(t.subtotal)} />
          {t.discount > 0 && <Line label="Reward" value={'−' + rupees(t.discount)} tone="var(--veg)" />}
          <Line label="Taxes" value={rupees(t.tax)} />
          {fee > 0 && <Line label="Express delivery" value={rupees(fee)} />}
          {t.company > 0 && <Line label={`${company.name} meal credit`} value={'−' + rupees(t.company)} tone="var(--veg)" />}
          {t.pass > 0 && <Line label={`Meal pass · ${pass.planName}`} value={'−' + rupees(t.pass)} tone="var(--veg)" />}
          <div style={{ height: 1, background: 'var(--line)' }} />
          <Line label="You pay" value={rupees(t.you)} strong />
        </div>

        {usable.length > 0 && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <b style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="gift" size={18} color="var(--green)" />Your Lunch Club rewards</b>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {usable.map(v => <button key={v.id} className={'pick' + (v.id === voucherId ? ' on' : '')} style={{ flexDirection: 'row', gap: 6 }} onClick={() => setVoucherId(x => x === v.id ? null : v.id)}><Icon name="tag" size={14} />{VOUCHERS[v.prize].label || v.prize}</button>)}
            </div>
            {itemVoucherMissing && <span className="tiny" style={{ color: 'var(--warn-fg)' }}>Add a {byId(VOUCHERS[voucher.prize].item).name} to use this reward.</span>}
          </div>
        )}

        {company ? (
          <div style={{ background: 'var(--green)', color: 'var(--on-dark)', borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, cursor: t.creditOk ? 'pointer' : 'default' }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ font: '700 16px var(--display)' }}>Use meal credit</b>
                <span className="tiny" style={{ color: 'var(--on-dark-2)' }}>{!t.creditOk ? `${company.name} credit works for ${CREDIT_WINDOWS.join(' and ').toLowerCase()} only` : `${company.name} pays up to ${rupees(company.amount)} a day · ${rupees(left)} left ${pick?.tomorrow ? 'tomorrow' : 'today'}`}</span></span>
              <input type="checkbox" checked={credit && t.creditOk} disabled={!t.creditOk || left === 0} onChange={() => setCredit(c => !c)} style={{ width: 22, height: 22, accentColor: 'var(--saffron)', margin: 0 }} />
            </label>
            <div style={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', background: 'rgba(244,241,232,.15)' }}>
              <div style={{ width: coPct + '%', background: 'var(--mint)', transition: 'width .5s' }} />
              <div style={{ width: 100 - coPct + '%', background: 'var(--saffron)', transition: 'width .5s' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>Company {rupees(t.company)}</span><span>You pay {rupees(t.you)}</span></div>
          </div>
        ) : user ? (
          <Link to="/profile" className="card" style={{ textDecoration: 'none', color: 'var(--ink)', fontSize: 13, display: 'flex', gap: 10, alignItems: 'center' }}><Icon name="building" color="var(--green)" /><span style={{ flex: 1 }}>Link your work e-mail in Profile to use company meal credit.</span><Icon name="arrowRight" size={16} /></Link>
        ) : (
          <Link to="/login" state={{ from: '/cart' }} className="card" style={{ textDecoration: 'none', color: 'var(--ink)', fontSize: 13, display: 'flex', gap: 10, alignItems: 'center' }}><Icon name="user" color="var(--green)" /><span style={{ flex: 1 }}>Ordering as a guest. Log in to use company meal credit and earn Lunch Club points.</span><Icon name="arrowRight" size={16} /></Link>
        )}

        {user && pass && (
          <label className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: t.passOk ? 'pointer' : 'default', border: `1.5px solid ${usePass && t.passOk ? 'var(--green)' : 'var(--line)'}` }}>
            <Icon name="ticket" color="var(--green)" />
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <b style={{ fontSize: 15 }}>Use meal pass{t.pass > 0 ? ` · −${rupees(t.pass)}` : ''}</b>
              <span className="tiny muted">{t.passOk ? `${pass.planName} · covers up to ${rupees(pass.slots[pick.win].cap)} · one ${pick.win.toLowerCase()} meal from the pass` : t.passWhy}</span>
            </span>
            <input type="checkbox" checked={usePass && t.passOk} disabled={!t.passOk} onChange={() => setUsePass(v => !v)} style={{ width: 22, height: 22, accentColor: 'var(--green)', margin: 0 }} />
          </label>
        )}
        {user && !pass && (
          <Link to="/plans" className="card" style={{ textDecoration: 'none', color: 'var(--ink)', fontSize: 13, display: 'flex', gap: 10, alignItems: 'center' }}><Icon name="ticket" color="var(--green)" /><span style={{ flex: 1 }}>Eat here most days? Save with a monthly meal pass.</span><Icon name="arrowRight" size={16} /></Link>
        )}

        {t.you > 0
          ? <button onClick={() => setPicker(true)} className="small muted" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px', border: 0, background: 'none', textAlign: 'left' }}><Icon name="card" size={18} color="var(--green)" />Pay {rupees(t.you)} by {PAY_METHODS.find(p => p[0] === payWith)[1]}<span style={{ marginLeft: 'auto', color: 'var(--green)', fontWeight: 600 }}>Change</span></button>
          : <div className="notice good"><Icon name="check" size={16} /><span>Fully covered by {covered}. Nothing to pay.</span></div>}
        {blocker && <div className="notice bad"><Icon name="alert" size={16} /><span>{blocker}</span></div>}
        <button className="btn btn-primary btn-block desk-only" style={{ height: 56, borderRadius: 28, fontSize: 16 }} disabled={paying || !!blocker} onClick={pay}>
          {paying ? (t.you > 0 ? `Waiting for ${PAY_METHODS.find(p => p[0] === payWith)[1].replace('UPI · ', '')}…` : 'Placing your order…') : t.you > 0 ? `Pay ${rupees(t.you)}` : 'Place order'}
        </button>
        {!blocker && <span className="tiny muted desk-only" style={{ textAlign: 'center' }}>Payments go through Razorpay. FoodHub never sees your card or UPI PIN.</span>}
        </div>
      </div>

      <div className="footer-bar mobile-only">
        <div style={{ position: 'relative', height: 60, borderRadius: 30, background: blocker ? 'var(--muted)' : 'var(--green)', overflow: 'hidden', flex: 1 }}>
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `calc(${swipe}% + 30px)`, background: 'rgba(253,186,77,.25)', borderRadius: 30 }} />
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--on-dark)', fontWeight: 600, paddingLeft: 40, pointerEvents: 'none' }}>
            {paying ? (t.you > 0 ? `Waiting for ${PAY_METHODS.find(p => p[0] === payWith)[1].replace('UPI · ', '')}…` : 'Placing your order…') : blocker ? 'Fix the note above to pay' : t.you > 0 ? `Swipe to pay ${rupees(t.you)}` : 'Swipe to place order'}
          </div>
          <input className="swipe" type="range" min="0" max="100" value={swipe} disabled={paying || !!blocker} aria-label={t.you > 0 ? `Swipe to pay ${rupees(t.you)}` : 'Swipe to place order'}
            onChange={e => { const v = +e.target.value; setSwipe(v); if (v >= 95) pay(); }}
            onKeyDown={e => { if (e.key === 'Enter') pay(); }}
            onPointerUp={() => { if (swipe < 95) setSwipe(0); }} onTouchEnd={() => { if (swipe < 95) setSwipe(0); }} />
        </div>
      </div>

      {picker && (
        <Modal title="Pay with" sub={`${rupees(t.you)} to Sigmanix Cafeteria`} onClose={() => setPicker(false)}>
          {PAY_METHODS.map(([k, l]) => (
            <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, height: 52, padding: '0 14px', background: '#fff', border: `1.5px solid ${payWith === k ? 'var(--green)' : 'var(--line)'}`, borderRadius: 14, cursor: 'pointer' }}>
              <input type="radio" name="pay" checked={payWith === k} onChange={() => { setPayWith(k); setPicker(false); }} style={{ width: 20, height: 20, accentColor: 'var(--green)', margin: 0 }} />
              <Icon name={k === 'card' ? 'card' : 'qr'} size={18} color="var(--green)" /><span style={{ flex: 1, fontWeight: 600 }}>{l}</span>
            </label>
          ))}
          <span className="tiny muted">Payments go through Razorpay. FoodHub never sees your card or UPI PIN.</span>
        </Modal>
      )}
    </div>
  );
}
