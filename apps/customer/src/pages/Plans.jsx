import React, { useState } from 'react';
import { Icon, rupees, Modal, useToast } from '@foodhub/ui';
import { MEAL_PLANS, PASS_RULES, planMeals, planValue, passStatus, passEnd, passLeft, passUsed, passDaysLeft, passRefund, pauseProblem, canRenew, renewStart, fmtDay, addDays, todayKey } from '@foodhub/data';
import { api, useShared } from '@foodhub/api';
import { useStore, PAY_METHODS } from '../store.jsx';
import { TopBar, LoginGate, Line } from '../components.jsx';

const TONE = { Active: 'good', 'Paused today': 'info', 'Starts soon': 'info', 'Used up': 'warn', Expired: 'plain', Cancelled: 'bad' };
const slotText = slots => Object.entries(slots).map(([w, s]) => `${s.meals} ${w.toLowerCase()}${s.meals === 1 ? '' : 's'} up to ${rupees(s.cap)}`).join(' + ');

// Buy a plan: new pass today, or a renewal that starts the day after the running one ends.
function BuyModal({ plan, running, onClose }) {
  const toast = useToast();
  const { user } = useStore();
  const [payWith, setPayWith] = useState('gpay');
  const [busy, setBusy] = useState(false);
  const start = renewStart(running);
  async function buy() {
    setBusy(true);
    try {
      const p = await api.buyPass({ planId: plan.id, phone: user.phone, name: user.name, payWith: PAY_METHODS.find(m => m[0] === payWith)[1] });
      toast(p.start === todayKey() ? `${p.planName} is on. Use it on your next order.` : `${p.planName} bought. It starts on ${fmtDay(p.start)}.`);
      onClose();
    } catch (e) { toast(e.message || 'Payment did not go through. You were not charged.', 'bad'); setBusy(false); }
  }
  return (
    <Modal title={running ? `Renew with ${plan.name}` : `Buy ${plan.name}`} sub={`${rupees(plan.price)} to Sigmanix Cafeteria`} onClose={onClose}
      footer={<button className="btn btn-primary btn-block" style={{ height: 52, borderRadius: 26 }} disabled={busy} onClick={buy}>{busy ? `Waiting for ${PAY_METHODS.find(m => m[0] === payWith)[1].replace('UPI · ', '')}…` : `Pay ${rupees(plan.price)}`}</button>}>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6, background: 'var(--cream)' }}>
        <Line label="Includes" value={slotText(plan.slots)} />
        <Line label="Starts" value={start === todayKey() ? 'Today' : fmtDay(start)} />
        <Line label="Ends" value={fmtDay(addDays(start, plan.days - 1))} />
        <Line label="Total" value={rupees(plan.price)} strong />
      </div>
      {PAY_METHODS.map(([k, l]) => (
        <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, height: 48, padding: '0 14px', background: '#fff', border: `1.5px solid ${payWith === k ? 'var(--green)' : 'var(--line)'}`, borderRadius: 14, cursor: 'pointer' }}>
          <input type="radio" name="passpay" checked={payWith === k} onChange={() => setPayWith(k)} style={{ width: 20, height: 20, accentColor: 'var(--green)', margin: 0 }} />
          <Icon name={k === 'card' ? 'card' : 'qr'} size={18} color="var(--green)" /><span style={{ flex: 1, fontWeight: 600 }}>{l}</span>
        </label>
      ))}
      <span className="tiny muted">Payments go through Razorpay. The pass is a one-time payment and does not renew by itself.</span>
    </Modal>
  );
}

function PauseModal({ p, onClose }) {
  const toast = useToast();
  const [list] = useShared('passes');
  const days = Array.from({ length: 14 }, (_, i) => addDays(todayKey(), i + 1)).filter(d => d <= passEnd(p) || (p.paused || []).includes(d));
  async function toggle(d) {
    const on = (p.paused || []).includes(d);
    try { await api.pausePass(p.id, d, !on); toast(on ? `${fmtDay(d)} is back on your pass` : `Paused on ${fmtDay(d)}. Your pass now ends on ${fmtDay(addDays(passEnd(p), 1))}.`); }
    catch (e) { toast(e.message, 'bad'); }
  }
  return (
    <Modal title="Pause your pass" sub={`On leave or working from home? Pause up to ${PASS_RULES.pauseDays} days; the pass ends that much later.`} onClose={onClose}
      footer={<button className="btn btn-primary" onClick={onClose}>Done</button>}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {days.map(d => {
          const on = (p.paused || []).includes(d);
          const why = on ? '' : pauseProblem(p, d, list, PASS_RULES);
          const label = new Date(d + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
          return <button key={d} className={'pick' + (on ? ' on' : '')} disabled={!!why} title={why} style={why ? { opacity: .45 } : undefined} aria-pressed={on} onClick={() => toggle(d)}><b>{label}</b><span style={{ fontSize: 11, opacity: .8 }}>{on ? 'Paused · tap to undo' : 'Tap to pause'}</span></button>;
        })}
      </div>
      <span className="tiny muted">{(p.paused || []).length} of {PASS_RULES.pauseDays} pause days used.</span>
    </Modal>
  );
}

function CancelModal({ p, onClose }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const refund = passRefund(p, PASS_RULES);
  async function cancel() {
    setBusy(true);
    try { const r = await api.cancelPass(p.id); toast(r.refund ? `Pass cancelled. ${rupees(r.refund)} goes back to your ${p.payWith} in 5–7 working days.` : 'Pass cancelled.'); onClose(); }
    catch (e) { toast(e.message, 'bad'); setBusy(false); }
  }
  return (
    <Modal title="Cancel your meal pass?" sub={`${p.planName} · paid ${rupees(p.price)}`} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Keep my pass</button><button className="btn btn-primary" style={{ background: 'var(--nonveg)', borderColor: 'var(--nonveg)' }} disabled={busy} onClick={cancel}>{busy ? 'Cancelling…' : 'Yes, cancel'}</button></>}>
      <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>
        {p.start > todayKey() ? `Your pass has not started yet, so you get all ${rupees(refund)} back.`
          : refund ? `You have ${passLeft(p)} meals left. We refund their share of what you paid: ${rupees(refund)} to your ${p.payWith}.`
            : 'Unused meals are not refunded at this cafeteria.'} The pass stops working straight away.
      </p>
    </Modal>
  );
}

function PassCard({ p }) {
  const [pausing, setPausing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [history, setHistory] = useState(false);
  const st = passStatus(p);
  const today = todayKey();
  const usedToday = (p.used || []).filter(u => u.day === today);
  const live = ['Active', 'Paused today', 'Starts soon'].includes(st);
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, ...(live ? { border: '1.5px solid var(--green)' } : {}) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ width: 44, height: 44, borderRadius: 14, background: 'var(--saffron-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Icon name="ticket" color="var(--green)" /></span>
        <span style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <b style={{ font: '700 17px var(--display)' }}>{p.planName}</b>
          <span className="tiny muted">{fmtDay(p.start)} – {fmtDay(passEnd(p))}{st === 'Active' || st === 'Paused today' ? ` · ${passDaysLeft(p)} days left` : ''}{p.paused?.length ? ` · ${p.paused.length} paused` : ''}</span>
        </span>
        <span className={'tag ' + (TONE[st] || 'plain')}>{st}</span>
      </div>
      {st !== 'Cancelled' && Object.entries(p.slots).map(([w, s]) => (
        <div key={w} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span><b>{passLeft(p, w)}</b> of {s.meals} {w.toLowerCase()} meals left</span><span className="muted">up to {rupees(s.cap)} each</span></div>
          <div style={{ height: 8, borderRadius: 4, background: 'var(--cream-2)', overflow: 'hidden' }}><div style={{ height: 8, width: `${passLeft(p, w) / s.meals * 100}%`, background: 'var(--mint)', transition: 'width .5s' }} /></div>
        </div>
      ))}
      {st === 'Cancelled' && <span className="small muted">Cancelled {p.cancelledBy && p.cancelledBy !== 'Customer' ? 'by the cafeteria ' : ''}on {new Date(p.cancelledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}{p.refund ? ` · ${rupees(p.refund)} refunded to ${p.payWith}` : ''}</span>}
      {usedToday.length > 0 && <div className="notice good"><Icon name="check" size={16} /><span>Used today: {usedToday.map(u => `${u.window.toLowerCase()} (${rupees(u.amount)} on #${u.order})`).join(', ')}</span></div>}
      {p.paused?.some(d => d >= today) && <span className="tiny muted">Paused on {p.paused.filter(d => d >= today).map(fmtDay).join(', ')}</span>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(st === 'Active' || st === 'Paused today') && <button className="btn" style={{ flex: 1 }} onClick={() => setPausing(true)}><Icon name="calendar" size={16} />Pause days</button>}
        {(p.used || []).length > 0 && <button className="btn" style={{ flex: 1 }} onClick={() => setHistory(h => !h)} aria-expanded={history}><Icon name="receipt" size={16} />{history ? 'Hide meals' : `Meals used (${passUsed(p)})`}</button>}
        {live && <button className="btn" style={{ flex: 1, color: 'var(--nonveg)' }} onClick={() => setCancelling(true)}><Icon name="x" size={16} />Cancel pass</button>}
      </div>
      {history && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--cream-2)', paddingTop: 10 }}>
          {[...p.used].sort((a, b) => b.at - a.at).map(u => <div key={u.order + u.window} className="item-row" style={{ fontSize: 13 }}><span>{fmtDay(u.day)} · {u.window} · #{u.order}{u.by === 'counter' ? ' · counter' : ''}</span><b>{rupees(u.amount)}</b></div>)}
        </div>
      )}
      {pausing && <PauseModal p={p} onClose={() => setPausing(false)} />}
      {cancelling && <CancelModal p={p} onClose={() => setCancelling(false)} />}
    </div>
  );
}

export default function Plans() {
  const { user, myPasses } = useStore();
  const [buying, setBuying] = useState(null);
  if (!user) return <LoginGate title="Meal pass" text="Log in with your mobile number to buy a meal pass. It works in the app and at the counter." />;

  const today = todayKey();
  const live = myPasses.filter(p => p.status !== 'cancelled' && passEnd(p) >= today);
  const running = live.find(p => p.start <= today) || null;
  const upcoming = live.find(p => p.start > today) || null;
  const past = myPasses.filter(p => p !== running && p !== upcoming).slice(0, 4);
  const renewOk = canRenew(running, PASS_RULES) && !upcoming;
  const plans = MEAL_PLANS.filter(p => p.active !== false);
  const lockText = upcoming ? `Your next pass starts on ${fmtDay(upcoming.start)}.` : running ? `Renewal opens ${PASS_RULES.renewDays} days before your pass ends on ${fmtDay(passEnd(running))}.` : '';

  return (
    <div className="screen wide">
      <TopBar title="Meal pass" />
      <div style={{ padding: '8px 16px 32px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {(running || upcoming) && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 className="h2" style={{ fontSize: 18 }}>Your pass</h2>
            {running && <PassCard p={running} />}
            {upcoming && <PassCard p={upcoming} />}
          </section>
        )}

        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="h2" style={{ fontSize: 18 }}>{running || upcoming ? 'Renew or switch plan' : 'Pick a plan'}</h2>
          {!renewOk && <div className="notice info"><Icon name="info" size={16} /><span>{lockText}</span></div>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
            {plans.map(pl => {
              const worth = planValue(pl), save = worth - pl.price;
              return (
                <div key={pl.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, position: 'relative', ...(pl.tag ? { border: '1.5px solid var(--saffron-line)' } : {}) }}>
                  {pl.tag && <span className="tag warn" style={{ position: 'absolute', top: 14, right: 14 }}>{pl.tag}</span>}
                  <b style={{ font: '700 18px var(--display)' }}>{pl.name}</b>
                  <span className="small muted" style={{ minHeight: 36 }}>{pl.blurb}</span>
                  <span style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}><b style={{ font: '800 28px var(--display)' }}>{rupees(pl.price)}</b><span className="small muted">/ {pl.days} days</span></span>
                  <span className="tiny" style={{ color: 'var(--veg)', fontWeight: 600 }}>{save > 0 ? `Up to ${rupees(worth)} of food · save ${rupees(save)}` : `Up to ${rupees(worth)} of food`}</span>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
                    {Object.entries(pl.slots).map(([w, s]) => <li key={w}>{s.meals} {w.toLowerCase()} meals, up to {rupees(s.cap)} each</li>)}
                    <li>About {rupees(Math.round(pl.price / planMeals(pl)))} a meal</li>
                  </ul>
                  <button className="btn btn-primary" style={{ marginTop: 'auto' }} disabled={!renewOk} onClick={() => setBuying(pl)}>{running ? 'Renew with this' : 'Buy pass'}</button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <b style={{ fontSize: 15 }}>How the pass works</b>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }} className="muted">
            <li>Each order in a meal time your pass covers uses one meal, up to that meal's value. You pay anything above it.</li>
            <li>One pass meal per meal time a day. It works for desk delivery, pickup, dine-in and at the counter (give your mobile number).</li>
            <li>If your company gives meal credit, that is used first and the pass pays what is left.</li>
            <li>Pause up to {PASS_RULES.pauseDays} days for leave; your pass ends that much later. Unused meals end with the pass.</li>
            <li>{PASS_RULES.refundUnused ? 'Cancel any time: you get back the share of unused meals.' : 'Cancel any time before it starts for a full refund.'} A cancelled order gives its meal back.</li>
          </ul>
        </section>

        {past.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 className="h2" style={{ fontSize: 18 }}>Earlier passes</h2>
            {past.map(p => <PassCard key={p.id} p={p} />)}
          </section>
        )}
      </div>
      {buying && <BuyModal plan={buying} running={running} onClose={() => setBuying(null)} />}
    </div>
  );
}
