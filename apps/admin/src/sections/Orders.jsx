import React, { useState } from 'react';
import { rupees, Modal, Field, Icon, CodeBoxes, Keypad, useToast } from '@foodhub/ui';
import { RUNNERS } from '@foodhub/data';
import { api } from '@foodhub/api';
import { statusTag, useQuery, SearchNote } from './shared.jsx';
import { useAdmin, can, REFUND_LIMIT_MANAGER } from '../store.jsx';

const TABS = ['All', 'New', 'Preparing', 'Ready', 'On floor run', 'Delayed', 'Completed', 'Cancelled'];
const STEPS = ['Placed', 'Accepted', 'Preparing', 'Ready', 'Delivered'];
const IDX = { New: 0, Preparing: 2, Delayed: 2, Ready: 3, 'On floor run': 3, Completed: 4, Cancelled: 0 };
const REASONS = ['Item missing', 'Wrong item', 'Quality complaint', 'Very late', 'Charged twice', 'Other'];

function PinStep({ onOk }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  async function key(k) {
    if (k === 'del') { setPin(p => p.slice(0, -1)); return; }
    if (k === 'clr') { setPin(''); return; }
    const n = (pin + k).slice(0, 4); setPin(n); setErr('');
    if (n.length < 4) return;
    try { const r = await api.managerCheck(n); onOk(r.name); } catch (e) { setErr(e.message); setPin(''); }
  }
  return (
    <>
      <CodeBoxes value={pin} error={!!err} />
      <span style={{ textAlign: 'center', fontSize: 13, color: err ? 'var(--nonveg)' : 'var(--muted)' }}>{err || (api.isMock ? 'Demo manager PIN: 9999' : 'Shift manager PIN')}</span>
      <div style={{ maxWidth: 300, alignSelf: 'center', width: '100%' }}><Keypad onKey={key} /></div>
    </>
  );
}

export default function Orders() {
  const toast = useToast();
  const q = useQuery();
  const { orders, setOrders, user, log } = useAdmin();
  const [tab, setTab] = useState('All');
  const match = o => !q || [o.no, o.cust, o.type, o.ch].some(x => x.toLowerCase().includes(q));
  const list = orders.filter(x => (tab === 'All' || x.status === tab) && match(x));
  const [sel, setSel] = useState(() => (list[0] || orders[0]).no);
  const [modal, setModal] = useState(null); // 'refund' | 'runner' | 'cancel'
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [pinStep, setPinStep] = useState(false);
  const [runner, setRunner] = useState('');
  const o = orders.find(x => x.no === sel) || orders[0];
  const si = IDX[o.status];
  const refundable = o.total - o.refunded;
  const limit = can(user, 'refundAny') ? refundable : Math.min(refundable, REFUND_LIMIT_MANAGER);
  const amt = Number(amount) || 0;
  const amtErr = !amount ? '' : amt <= 0 ? 'Enter an amount' : amt > refundable ? `Only ${rupees(refundable)} is left to refund` : amt > limit ? `Managers can refund up to ${rupees(REFUND_LIMIT_MANAGER)}. Ask the admin.` : '';

  const patch = (no, fn) => setOrders(os => os.map(x => (x.no === no ? fn(x) : x)));
  function openRefund() { setAmount(String(Math.min(refundable, limit))); setReason(''); setPinStep(false); setModal('refund'); }

  async function doRefund(managerName) {
    const r = await api.refund(o.no, amt, reason);
    patch(o.no, x => ({ ...x, refunded: x.refunded + amt, history: [...x.history, `${rupees(amt)} refunded (${reason}) · ${r.ref} · approved by ${managerName}`] }));
    log(`Refunded ${rupees(amt)} on ${o.no}: ${reason} (PIN by ${managerName})`);
    toast(`${rupees(amt)} refund started for ${o.no}`);
    setModal(null);
  }
  function doCancel() {
    patch(o.no, x => ({ ...x, status: 'Cancelled', refunded: x.total, history: [...x.history, `Cancelled by ${user.name} (${reason}) · full refund`] }));
    log(`Cancelled ${o.no} with full refund: ${reason}`);
    toast(`${o.no} cancelled · ${rupees(o.total)} refunded`);
    setModal(null);
  }
  function doRunner() {
    patch(o.no, x => ({ ...x, runner, history: [...x.history, `Runner changed to ${runner} by ${user.name}`] }));
    log(`Reassigned ${o.no} to ${runner}`);
    toast(`${o.no} now with ${runner}`); setModal(null);
  }
  const setStatus = s => { patch(o.no, x => ({ ...x, status: s, history: [...x.history, `Marked ${s} by ${user.name}`] })); log(`${o.no} marked ${s}`); };

  return (
    <div className="row">
      <section className="card" style={{ flex: '2 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {TABS.map(t => <button key={t} className={'chip' + (t === tab ? ' on' : '')} style={{ height: 36, fontSize: 13, fontWeight: 600 }} onClick={() => setTab(t)}>{t} · {t === 'All' ? orders.filter(match).length : orders.filter(x => x.status === t && match(x)).length}</button>)}
        </div>
        <SearchNote q={q} count={list.length} />
        <div className="scroll-x"><table className="table">
          <thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Type</th><th scope="col">Channel</th><th scope="col">Status</th><th scope="col" style={{ textAlign: 'right' }}>Total</th><th scope="col" style={{ textAlign: 'right' }}>Time</th></tr></thead>
          <tbody>
            {list.map(x => (
              <tr key={x.no} className={'click' + (x.no === sel ? ' sel' : '')} onClick={() => setSel(x.no)} tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') setSel(x.no); }}>
                <th scope="row">{x.no}</th><td>{x.cust}</td><td>{x.type}</td><td className="muted">{x.ch}</td><td>{statusTag(x.status)}</td>
                <td style={{ textAlign: 'right', fontWeight: 600 }}>{rupees(x.total)}{x.refunded > 0 && x.status !== 'Cancelled' && <div className="tiny" style={{ color: 'var(--nonveg)' }}>−{rupees(x.refunded)}</div>}</td><td style={{ textAlign: 'right' }} className="muted">{x.time}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 30 }}>No orders here</td></tr>}
          </tbody>
        </table></div>
      </section>
      <section className="card" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h2 className="h2">Order {o.no}</h2>{statusTag(o.status)}</div>
        <span className="small muted">{o.cust} · {o.type} · {o.ch}{o.runner ? ` · Runner ${o.runner}` : ''}</span>
        <div style={{ background: 'var(--cream)', borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14 }}>
          {o.items.map(([n, qn, p]) => <div key={n} className="item-row"><span>{qn}× {n}</span><span>{rupees(p)}</span></div>)}
          <div className="item-row" style={{ fontWeight: 700, borderTop: '1px solid var(--line)', paddingTop: 6 }}><span>Total</span><span>{rupees(o.total)}</span></div>
          {o.refunded > 0 && <div className="item-row" style={{ color: 'var(--nonveg)' }}><span>Refunded</span><span>−{rupees(o.refunded)}</span></div>}
          <span className="tiny muted">{o.pay}</span>
        </div>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {STEPS.map((l, i) => {
            const cancelled = o.status === 'Cancelled' && i === 1;
            const done = i <= si && !(o.status === 'Cancelled' && i > 0);
            return <li key={l} style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13 }}><span style={{ width: 12, height: 12, borderRadius: 6, background: cancelled ? 'var(--nonveg)' : done ? 'var(--veg)' : 'var(--line-2)' }} /><span style={{ flex: 1, color: done || cancelled ? 'var(--ink)' : 'var(--muted)' }}>{cancelled ? 'Cancelled' : l}</span><span className="muted">{done ? o.time : '—'}</span></li>;
          })}
        </ol>
        {o.history.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{o.history.map((h, i) => <span key={i} className="tiny muted">• {h}</span>)}</div>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {o.type.startsWith('Desk') && !['Completed', 'Cancelled'].includes(o.status) && <button className="btn" onClick={() => { setRunner(o.runner || RUNNERS[0]); setModal('runner'); }}>Reassign runner</button>}
          {['Preparing', 'New'].includes(o.status) && <button className="btn" onClick={() => setStatus('Delayed')}>Mark delayed</button>}
          {['New', 'Preparing', 'Delayed'].includes(o.status) && can(user, 'cancelOrder') && <button className="btn btn-danger" onClick={() => { setReason(''); setModal('cancel'); }}>Cancel order</button>}
          {o.status !== 'Cancelled' && refundable > 0 && can(user, 'refundSmall') && <button className="btn btn-danger" onClick={openRefund}>Refund · manager PIN</button>}
        </div>
        {o.status === 'Cancelled' && <span className="tiny muted">Cancelled orders are already refunded in full.</span>}
      </section>

      {modal === 'refund' && (
        <Modal title={`Refund ${o.no}`} sub={`Paid ${rupees(o.total)} · ${rupees(refundable)} left to refund`} onClose={() => setModal(null)}
          footer={!pinStep && <><button className="btn" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" disabled={!!amtErr || !amt || !reason} onClick={() => setPinStep(true)}>Continue</button></>}>
          {!pinStep ? (
            <>
              <Field label="Amount (₹)" error={amtErr} hint={user.role === 'manager' ? `Managers can refund up to ${rupees(REFUND_LIMIT_MANAGER)} per order` : 'Partial refunds are fine'}>
                <input className={'input' + (amtErr ? ' bad' : '')} inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, ''))} />
              </Field>
              <div className="label">Reason<div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{REASONS.map(r => <button key={r} className={'chip' + (reason === r ? ' on' : '')} style={{ height: 34, fontSize: 13 }} onClick={() => setReason(r)}>{r}</button>)}</div></div>
              {o.pay.includes('credit') && <div className="notice info"><Icon name="info" size={16} /><span>The company credit part goes back to the employee's daily balance; the UPI part goes back to their UPI.</span></div>}
            </>
          ) : <PinStep onOk={doRefund} />}
        </Modal>
      )}
      {modal === 'cancel' && (
        <Modal title={`Cancel ${o.no}?`} sub={`The customer gets ${rupees(o.total - o.refunded)} back`} onClose={() => setModal(null)}
          footer={<><button className="btn" onClick={() => setModal(null)}>Keep order</button><button className="btn btn-primary" style={{ background: 'var(--nonveg)', borderColor: 'var(--nonveg)' }} disabled={!reason} onClick={doCancel}>Cancel and refund</button></>}>
          <div className="label">Why?<div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{['Out of stock', 'Kitchen overloaded', 'Customer asked', 'Duplicate order'].map(r => <button key={r} className={'chip' + (reason === r ? ' on' : '')} style={{ height: 34, fontSize: 13 }} onClick={() => setReason(r)}>{r}</button>)}</div></div>
          <span className="tiny muted">The customer gets a WhatsApp message with the reason. The kitchen ticket is removed.</span>
        </Modal>
      )}
      {modal === 'runner' && (
        <Modal title={`Runner for ${o.no}`} sub={o.type} onClose={() => setModal(null)}
          footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" disabled={runner === o.runner} onClick={doRunner}>Assign</button></>}>
          {RUNNERS.map(r => (
            <label key={r} style={{ display: 'flex', alignItems: 'center', gap: 12, height: 48, padding: '0 14px', background: '#fff', border: `1.5px solid ${runner === r ? 'var(--green)' : 'var(--line)'}`, borderRadius: 14, cursor: 'pointer' }}>
              <input type="radio" name="runner" checked={runner === r} onChange={() => setRunner(r)} style={{ accentColor: 'var(--green)' }} /><span style={{ flex: 1, fontWeight: 600 }}>{r}</span>{o.runner === r && <span className="tag plain">Current</span>}
            </label>
          ))}
        </Modal>
      )}
    </div>
  );
}
