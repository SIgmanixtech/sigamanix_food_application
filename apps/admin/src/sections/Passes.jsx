import React, { useState } from 'react';
import { Modal, Field, Icon, Switch, rupees, useToast, downloadCsv } from '@foodhub/ui';
import { MEAL_WINDOWS, planMeals, planValue, passStatus, passEnd, passLeft, passUsed, passLeftValue, passRefund, fmtDay, todayKey } from '@foodhub/data';
import { api } from '@foodhub/api';
import { useAdmin, can } from '../store.jsx';
import { useQuery, SearchNote, Locked, Chips } from './shared.jsx';

const TONE = { Active: 'good', 'Paused today': 'info', 'Starts soon': 'info', 'Used up': 'warn', Expired: 'plain', Cancelled: 'bad' };
const LIVE_ST = ['Active', 'Paused today', 'Starts soon'];
const FILTERS = { Live: LIVE_ST, 'Used up': ['Used up'], Ended: ['Expired', 'Cancelled'], All: null };
const slotText = slots => Object.entries(slots).map(([w, s]) => `${s.meals} ${w.toLowerCase()} · ${rupees(s.cap)}`).join(' + ');
const sameMonth = ts => { const d = new Date(ts), n = new Date(); return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear(); };

function PlanForm({ plan, onClose }) {
  const { plans, setPlans, log } = useAdmin();
  const toast = useToast();
  const isNew = !plan;
  const [f, setF] = useState(() => ({
    name: plan?.name || '', price: String(plan?.price || ''), days: String(plan?.days || 30), blurb: plan?.blurb || '', tag: plan?.tag || '',
    slots: Object.fromEntries(MEAL_WINDOWS.map(w => [w.id, { meals: String(plan?.slots[w.id]?.meals || 0), cap: String(plan?.slots[w.id]?.cap || (w.id === 'Lunch' || w.id === 'Dinner' ? 120 : 50)) }]))
  }));
  const [tried, setTried] = useState(false);
  const slots = Object.fromEntries(Object.entries(f.slots).filter(([, s]) => +s.meals > 0).map(([w, s]) => [w, { meals: +s.meals, cap: +s.cap }]));
  const draft = { price: +f.price, slots };
  const worth = Object.keys(slots).length ? planValue(draft) : 0;
  const err = {
    name: f.name.trim().length < 3 ? 'Enter a plan name' : plans.some(p => p !== plan && p.name.toLowerCase() === f.name.trim().toLowerCase()) ? 'Another plan has this name' : '',
    price: !(+f.price >= 100 && +f.price <= 20000) ? '₹100 to ₹20,000' : '',
    days: !(+f.days >= 7 && +f.days <= 92) ? '7 to 92 days' : '',
    slots: !Object.keys(slots).length ? 'Include at least one meal time'
      : Object.entries(slots).find(([, s]) => s.meals > +f.days) ? 'A meal time cannot have more meals than days (one a day)'
        : Object.entries(slots).find(([, s]) => !(s.cap >= 10 && s.cap <= 500)) ? 'Each meal covers ₹10 to ₹500' : ''
  };
  function save() {
    setTried(true);
    if (Object.values(err).some(Boolean)) return;
    const next = { name: f.name.trim(), price: +f.price, days: +f.days, blurb: f.blurb.trim(), tag: f.tag.trim() || undefined, slots };
    if (isNew) {
      const id = next.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) + Date.now().toString().slice(-3);
      setPlans(ps => [...ps, { id, ...next, active: true }]);
      log(`Added meal pass plan ${next.name} at ${rupees(next.price)}`); toast(`${next.name} is on sale in the app`);
    } else {
      setPlans(ps => ps.map(p => (p.id === plan.id ? { ...p, ...next } : p)));
      log(`Changed meal pass plan ${next.name}${plan.price !== next.price ? `: price ${rupees(plan.price)} → ${rupees(next.price)}` : ''}`);
      toast('Saved. Passes already bought keep the terms they were sold with.');
    }
    onClose();
  }
  const e = k => (tried ? err[k] : '');
  const setSlot = (w, k, v) => setF(x => ({ ...x, slots: { ...x.slots, [w]: { ...x.slots[w], [k]: v.replace(/\D/g, '') } } }));
  return (
    <Modal title={isNew ? 'Add a meal pass plan' : `Edit ${plan.name}`} width={560} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>{isNew ? 'Add plan' : 'Save'}</button></>}>
      <Field label="Plan name" error={e('name')}><input className="input" autoFocus value={f.name} onChange={x => setF(v => ({ ...v, name: x.target.value }))} placeholder="Lunch Pass 20" /></Field>
      <div style={{ display: 'flex', gap: 10 }}>
        <Field label="Price (₹, incl. GST)" style={{ flex: 1 }} error={e('price')}><input className="input" inputMode="numeric" value={f.price} onChange={x => setF(v => ({ ...v, price: x.target.value.replace(/\D/g, '') }))} /></Field>
        <Field label="Valid for (days)" style={{ flex: 1 }} error={e('days')}><input className="input" inputMode="numeric" value={f.days} onChange={x => setF(v => ({ ...v, days: x.target.value.replace(/\D/g, '') }))} /></Field>
      </div>
      <Field label="Meals in the pass" error={e('slots')} hint="0 meals = that meal time is not included. Each meal covers up to its value; the customer pays above it.">
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', gap: 8, alignItems: 'center' }}>
          <span /><span className="tiny muted">Meals</span><span className="tiny muted">Value each (₹)</span>
          {MEAL_WINDOWS.map(w => (
            <React.Fragment key={w.id}>
              <b className="small">{w.id}</b>
              <input className="input" inputMode="numeric" aria-label={`${w.id} meals`} value={f.slots[w.id].meals} onChange={x => setSlot(w.id, 'meals', x.target.value)} />
              <input className="input" inputMode="numeric" aria-label={`${w.id} value per meal`} value={f.slots[w.id].cap} disabled={!(+f.slots[w.id].meals > 0)} onChange={x => setSlot(w.id, 'cap', x.target.value)} />
            </React.Fragment>
          ))}
        </div>
      </Field>
      {worth > 0 && +f.price > 0 && (
        <div className={'notice ' + (+f.price >= worth ? 'warn' : 'info')}><Icon name="info" size={16} /><span>Worth up to {rupees(worth)} of food. {+f.price >= worth ? 'The price is not below that, so nobody saves by buying it.' : `Customers save up to ${rupees(worth - +f.price)} (${Math.round((worth - +f.price) / worth * 100)}%), about ${rupees(Math.round(+f.price / planMeals(draft)))} a meal.`}</span></div>
      )}
      <Field label="One line for the app (optional)"><input className="input" value={f.blurb} maxLength={70} onChange={x => setF(v => ({ ...v, blurb: x.target.value }))} placeholder="Lunch on every working day of the month" /></Field>
      <Field label="Badge (optional)"><input className="input" value={f.tag} maxLength={18} onChange={x => setF(v => ({ ...v, tag: x.target.value }))} placeholder="Most popular" /></Field>
    </Modal>
  );
}

function Rules({ edit }) {
  const { passRules, setPassRules, log } = useAdmin();
  const toast = useToast();
  const [d, setD] = useState(passRules);
  const changed = JSON.stringify(d) !== JSON.stringify(passRules);
  const ok = d.pauseDays >= 0 && d.pauseDays <= 15 && d.renewDays >= 0 && d.renewDays <= 15;
  return (
    <section className="card" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="h2">Pass rules</h2>
      <Field label="Pause days allowed per pass" hint="For leave. The pass ends that many days later."><input className="input" inputMode="numeric" disabled={!edit} value={d.pauseDays} onChange={x => setD(v => ({ ...v, pauseDays: +x.target.value.replace(/\D/g, '').slice(0, 2) }))} /></Field>
      <Field label="Renewal opens (days before the end)"><input className="input" inputMode="numeric" disabled={!edit} value={d.renewDays} onChange={x => setD(v => ({ ...v, renewDays: +x.target.value.replace(/\D/g, '').slice(0, 2) }))} /></Field>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>Refund unused meals on cancel</b><span className="tiny muted">Off: only passes not yet started are refunded</span></span>
        <Switch label="Refund unused meals" on={d.refundUnused} onChange={v => edit && setD(x => ({ ...x, refundUnused: v }))} />
      </div>
      {edit ? <button className="btn btn-primary" disabled={!changed || !ok} onClick={() => { setPassRules(d); log(`Changed meal pass rules: ${d.pauseDays} pause days, renew ${d.renewDays} days before, refunds ${d.refundUnused ? 'on' : 'off'}`); toast('Pass rules saved'); }}>Save rules</button>
        : <Locked text="Only the admin changes pass rules" />}
    </section>
  );
}

function PassDetail({ p, onClose }) {
  const { user, log } = useAdmin();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const st = passStatus(p);
  const refund = passRefund(p);
  async function cancel() {
    setBusy(true);
    try {
      const r = await api.cancelPass(p.id, user.name);
      log(`Cancelled meal pass ${p.id} for ${p.name} (${p.phone})${r.refund ? ` · refund ${rupees(r.refund)}` : ''}`);
      toast(r.refund ? `Cancelled. Refund ${rupees(r.refund)} to ${p.payWith}.` : 'Cancelled.');
      onClose();
    } catch (e) { toast(e.message, 'bad'); setBusy(false); }
  }
  return (
    <Modal title={`${p.name} · ${p.planName}`} sub={`${p.id} · ${p.phone} · bought ${new Date(p.bought).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} by ${p.payWith} · ${rupees(p.price)}`} width={520} onClose={onClose}
      footer={LIVE_ST.includes(st) && (can(user, 'managePasses')
        ? (confirm ? <><button className="btn" onClick={() => setConfirm(false)}>Keep pass</button><button className="btn btn-danger" disabled={busy} onClick={cancel}>{busy ? 'Cancelling…' : `Cancel and refund ${rupees(refund)}`}</button></>
          : <button className="btn btn-danger" onClick={() => setConfirm(true)}>Cancel pass…</button>)
        : <Locked text="Only the admin cancels passes" />)}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><span className={'tag ' + TONE[st]}>{st}</span><span className="small muted">{fmtDay(p.start)} – {fmtDay(passEnd(p))}{p.paused?.length ? ` · paused ${p.paused.map(fmtDay).join(', ')}` : ''}</span></div>
      {Object.entries(p.slots).map(([w, s]) => <div key={w} className="item-row"><span>{w}: {passUsed(p, w)} used of {s.meals}, up to {rupees(s.cap)} each</span><b>{passLeft(p, w)} left</b></div>)}
      {p.status === 'cancelled' && <div className="notice bad"><Icon name="x" size={16} /><span>Cancelled by {p.cancelledBy || 'customer'} on {new Date(p.cancelledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · refund {rupees(p.refund || 0)}</span></div>}
      {confirm && <div className="notice warn"><Icon name="alert" size={16} /><span>The pass stops working at once. {refund ? `${rupees(refund)} goes back to the customer's ${p.payWith}` : 'No refund is due under the pass rules'}.</span></div>}
      <div className="scroll-x" style={{ maxHeight: 260, overflowY: 'auto' }}><table className="table" style={{ fontSize: 13 }}>
        <thead><tr><th scope="col">Day</th><th scope="col">Meal</th><th scope="col">Order</th><th scope="col">Where</th><th scope="col" style={{ textAlign: 'right' }}>Covered</th></tr></thead>
        <tbody>
          {![...(p.used || [])].length && <tr><td colSpan={5} className="muted">Not used yet</td></tr>}
          {[...(p.used || [])].sort((a, b) => b.at - a.at).map(u => <tr key={u.order + u.window}><td>{fmtDay(u.day)}</td><td>{u.window}</td><td>{u.order}</td><td>{u.by === 'counter' ? 'Counter' : 'App'}</td><td style={{ textAlign: 'right', fontWeight: 600 }}>{rupees(u.amount)}</td></tr>)}
        </tbody>
      </table></div>
    </Modal>
  );
}

export default function Passes() {
  const { plans, setPlans, passes, user, log } = useAdmin();
  const toast = useToast();
  const q = useQuery();
  const [filter, setFilter] = useState('Live');
  const [editing, setEditing] = useState(undefined);
  const [open, setOpen] = useState(null);
  const edit = can(user, 'managePasses');
  const today = todayKey();
  const all = passes || [];
  const live = all.filter(p => LIVE_ST.includes(passStatus(p)));
  const soldThisMonth = all.filter(p => sameMonth(p.bought));
  const refunds = all.filter(p => p.status === 'cancelled' && sameMonth(p.cancelledAt)).reduce((s, p) => s + (p.refund || 0), 0);
  const usedToday = all.flatMap(p => (p.used || []).filter(u => u.day === today));
  const owed = live.reduce((s, p) => s + passLeftValue(p), 0);
  const list = all.filter(p => (!FILTERS[filter] || FILTERS[filter].includes(passStatus(p))) && (!q || p.name.toLowerCase().includes(q) || p.phone.includes(q) || p.planName.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)))
    .sort((a, b) => b.bought - a.bought);
  const lastUse = p => (p.used || []).reduce((m, u) => (u.at > m ? u.at : m), 0);
  const subs = id => live.filter(p => p.planId === id).length;

  function exportCsv() {
    downloadCsv(`meal-passes-${today}.csv`, [['Pass', 'Customer', 'Mobile', 'Plan', 'Price', 'Paid by', 'Bought', 'Start', 'End', 'Meals used', 'Meals left', 'Status', 'Refund'],
      ...list.map(p => [p.id, p.name, p.phone, p.planName, p.price, p.payWith, new Date(p.bought).toLocaleDateString('en-IN'), p.start, passEnd(p), passUsed(p), passLeft(p), passStatus(p), p.refund || 0])]);
  }

  return (
    <>
      <div className="kpis">
        {[['Live passes', live.length, `${all.filter(p => passStatus(p) === 'Starts soon').length} starting soon`],
          ['Pass sales this month', rupees(soldThisMonth.reduce((s, p) => s + p.price, 0) - refunds), `${soldThisMonth.length} sold${refunds ? ` · ${rupees(refunds)} refunded` : ''}`],
          ['Pass meals today', usedToday.length, `${usedToday.filter(u => u.by === 'counter').length} at the counter · ${rupees(usedToday.reduce((s, u) => s + u.amount, 0))} covered`],
          ['Food still owed', rupees(owed), 'Prepaid meals not eaten yet, at full value']
        ].map(([l, v, sub]) => (
          <div key={l} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span className="small muted">{l}</span><b style={{ font: '800 30px var(--display)' }}>{v}</b><span className="tiny muted" style={{ fontWeight: 600 }}>{sub}</span></div>
        ))}
      </div>

      <div className="row">
        <section className="card scroll-x" style={{ flex: '2 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h2 className="h2">Plans</h2>{edit ? <button className="btn btn-primary" onClick={() => setEditing(null)}>+ Add plan</button> : <Locked text="Only the admin changes plans and prices" />}</div>
          <table className="table">
            <thead><tr><th scope="col">Plan</th><th scope="col" style={{ textAlign: 'right' }}>Price</th><th scope="col">Meals</th><th scope="col" style={{ textAlign: 'right' }}>Saves</th><th scope="col" style={{ textAlign: 'right' }}>Live</th><th scope="col">On sale</th>{edit && <th scope="col"><span className="sr-only">Edit</span></th>}</tr></thead>
            <tbody>
              {plans.map(p => (
                <tr key={p.id} style={{ opacity: p.active === false ? .55 : 1 }}>
                  <th scope="row"><span style={{ display: 'flex', flexDirection: 'column' }}><b>{p.name}</b><span className="tiny muted" style={{ fontWeight: 400 }}>{p.days} days{p.tag ? ` · ${p.tag}` : ''}</span></span></th>
                  <td style={{ textAlign: 'right', fontWeight: 700 }}>{rupees(p.price)}</td>
                  <td className="small">{slotText(p.slots)}</td>
                  <td style={{ textAlign: 'right' }}>{Math.max(0, Math.round((planValue(p) - p.price) / planValue(p) * 100))}%</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{subs(p.id)}</td>
                  <td><Switch label={`${p.name} on sale`} on={p.active !== false} onChange={v => { if (!edit) return; setPlans(ps => ps.map(x => (x.id === p.id ? { ...x, active: v } : x))); log(`${v ? 'Put' : 'Took'} ${p.name} ${v ? 'on' : 'off'} sale`); toast(v ? `${p.name} is on sale` : `${p.name} is off sale. Passes already bought keep working.`); }} /></td>
                  {edit && <td><button className="btn" style={{ height: 34 }} onClick={() => setEditing(p)}><Icon name="edit" size={14} />Edit</button></td>}
                </tr>
              ))}
            </tbody>
          </table>
          <span className="tiny muted">Price and meal changes apply to new passes only. Customers keep what they bought.</span>
        </section>
        <Rules edit={edit} />
      </div>

      <section className="card scroll-x" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 className="h2">Pass holders</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><Chips options={Object.keys(FILTERS)} value={filter} onChange={setFilter} /><button className="btn" onClick={exportCsv} disabled={!list.length}><Icon name="download" size={16} />CSV</button></div>
        </div>
        <SearchNote q={q} count={list.length} />
        <table className="table">
          <thead><tr><th scope="col">Customer</th><th scope="col">Plan</th><th scope="col">Period</th><th scope="col">Meals left</th><th scope="col">Last used</th><th scope="col">Status</th></tr></thead>
          <tbody>
            {!list.length && <tr><td colSpan={6} className="muted">No passes here.</td></tr>}
            {list.map(p => {
              const st = passStatus(p), total = planMeals(p), left = passLeft(p), lu = lastUse(p);
              return (
                <tr key={p.id} className="click" tabIndex={0} onClick={() => setOpen(p.id)} onKeyDown={e => { if (e.key === 'Enter') setOpen(p.id); }}>
                  <th scope="row"><span style={{ display: 'flex', flexDirection: 'column' }}><b>{p.name}</b><span className="tiny muted" style={{ fontWeight: 400 }}>{p.phone} · {p.id}</span></span></th>
                  <td>{p.planName}<div className="tiny muted">{rupees(p.price)}</div></td>
                  <td className="small">{fmtDay(p.start)} – {fmtDay(passEnd(p))}</td>
                  <td style={{ minWidth: 130 }}><div className="small" style={{ marginBottom: 4 }}><b>{left}</b> of {total}</div><div className="bar"><div style={{ width: left / total * 100 + '%', background: 'var(--green)' }} /></div></td>
                  <td className="small">{lu ? new Date(lu).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—'}</td>
                  <td><span className={'tag ' + TONE[st]}>{st}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      {editing !== undefined && <PlanForm plan={editing} onClose={() => setEditing(undefined)} />}
      {open && all.find(p => p.id === open) && <PassDetail p={all.find(p => p.id === open)} onClose={() => setOpen(null)} />}
    </>
  );
}
