import React, { useState } from 'react';
import { rupees, Modal, Field, Icon, Empty, CodeBoxes, Keypad, useToast } from '@foodhub/ui';
import { api } from '@foodhub/api';
import { useAdmin, can, REFUND_LIMIT_MANAGER } from '../store.jsx';
import { Chips, useQuery, SearchNote } from './shared.jsx';

const TABS = ['Open', 'Resolved', 'All'];
const REPLIES = ['Sorry about this. We have refunded you.', 'Sorry about this. The next one is on us: show this ticket at the counter.', 'We checked with the kitchen and the runner. Details below.'];

function PinPad({ onOk }) {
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
      <span style={{ textAlign: 'center', fontSize: 13, color: err ? 'var(--nonveg)' : 'var(--muted)' }}>{err || (api.isMock ? 'Demo manager PIN: 9999' : 'Shift manager PIN for the refund')}</span>
      <div style={{ maxWidth: 300, alignSelf: 'center', width: '100%' }}><Keypad onKey={key} /></div>
    </>
  );
}

export default function Complaints() {
  const toast = useToast();
  const q = useQuery();
  const { complaints, setComplaints, orders, setOrders, user, log } = useAdmin();
  const [tab, setTab] = useState('Open');
  const list = (complaints || []).filter(c => (tab === 'All' || (tab === 'Open' ? c.status === 'Open' : c.status !== 'Open')) && (!q || [c.id, c.orderId, c.issue, c.cust].some(x => String(x).toLowerCase().includes(q))));
  const [sel, setSel] = useState(null);
  const c = (complaints || []).find(x => x.id === sel) || list[0];
  const [reply, setReply] = useState('');
  const [refund, setRefund] = useState('');
  const [pinStep, setPinStep] = useState(false);
  const order = c && orders.find(o => o.no === c.orderId);
  const left = order ? order.total - order.refunded : 0;
  const limit = can(user, 'refundAny') ? left : Math.min(left, REFUND_LIMIT_MANAGER);
  const amt = Number(refund) || 0;
  const amtErr = !refund ? '' : amt > left ? `Only ${rupees(left)} left to refund on this order` : amt > limit ? `Managers can refund up to ${rupees(REFUND_LIMIT_MANAGER)}` : '';
  const [open, setOpen] = useState(false);

  function start() { setReply(''); setRefund(''); setPinStep(false); setOpen(true); }
  function finish(manager) {
    if (amt > 0 && order) {
      setOrders(os => os.map(o => (o.no === order.no ? { ...o, refunded: o.refunded + amt, history: [...o.history, `${rupees(amt)} refunded for complaint ${c.id} · approved by ${manager}`] } : o)));
    }
    setComplaints(list2 => list2.map(x => (x.id === c.id ? { ...x, status: 'Resolved', reply: reply.trim(), refund: amt, by: user.name, closedAt: Date.now() } : x)));
    log(`Resolved complaint ${c.id}${amt ? ` with ${rupees(amt)} refund` : ''}`);
    toast(`Reply sent to ${c.cust}${amt ? ` · ${rupees(amt)} refunded` : ''}`);
    setOpen(false);
  }

  if (!complaints || !complaints.length) {
    return <section className="card"><Empty icon="help" title="No complaints yet" text="When a customer raises a ticket in the app (Help and complaints), it shows up here straight away." /></section>;
  }

  return (
    <div className="row">
      <section className="card" style={{ flex: '2 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Chips options={TABS} value={tab} onChange={setTab} />
        <SearchNote q={q} count={list.length} />
        <div className="scroll-x"><table className="table">
          <thead><tr><th scope="col">Ticket</th><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Issue</th><th scope="col">Raised</th><th scope="col">Status</th></tr></thead>
          <tbody>
            {list.map(x => (
              <tr key={x.id} className={'click' + (c && x.id === c.id ? ' sel' : '')} onClick={() => setSel(x.id)} tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') setSel(x.id); }}>
                <th scope="row">{x.id}</th><td>#{x.orderId}</td><td>{x.cust}</td><td>{x.issue}</td>
                <td className="muted">{new Date(x.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td>
                <td><span className={'tag ' + (x.status === 'Open' ? 'warn' : 'good')}>{x.status}</span></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="muted" style={{ textAlign: 'center', padding: 30 }}>Nothing here</td></tr>}
          </tbody>
        </table></div>
      </section>
      {c && (
        <section className="card" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h2 className="h2">{c.id}</h2><span className={'tag ' + (c.status === 'Open' ? 'warn' : 'good')}>{c.status}</span></div>
          <span className="small muted">{c.cust}{c.phone ? ` · ${c.phone}` : ''} · order #{c.orderId}</span>
          <div style={{ background: 'var(--cream)', borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <b>{c.issue}</b>
            <span className="small">{c.note || 'No details given.'}</span>
            {c.photo && <span className="tiny muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Icon name="camera" size={14} />Photo attached</span>}
          </div>
          {order ? (
            <div className="small" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>{order.items.map(([n, qn]) => `${qn}× ${n}`).join(', ')}</span>
              <span className="muted">{order.type} · {order.status} · paid {rupees(order.total)}{order.refunded ? ` · ${rupees(order.refunded)} refunded` : ''}</span>
            </div>
          ) : <span className="tiny muted">This order is older than today's board.</span>}
          {c.status !== 'Open' && (
            <div className="notice good"><Icon name="check" size={16} /><span>{c.reply || 'Resolved'}{c.refund ? ` · ${rupees(c.refund)} refunded` : ''} · {c.by}</span></div>
          )}
          {c.status === 'Open' && <button className="btn btn-primary" onClick={start}>Reply and resolve</button>}
        </section>
      )}

      {open && c && (
        <Modal title={`Resolve ${c.id}`} sub={`${c.issue} · #${c.orderId}`} onClose={() => setOpen(false)}
          footer={!pinStep && <><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={reply.trim().length < 5 || !!amtErr} onClick={() => (amt > 0 ? setPinStep(true) : finish(user.name))}>{amt > 0 ? 'Continue to PIN' : 'Send reply'}</button></>}>
          {!pinStep ? (
            <>
              <Field label="Reply to the customer" hint="They see it in the app under Help and complaints">
                <textarea className="input" rows={3} value={reply} onChange={e => setReply(e.target.value)} placeholder="Write a short reply" />
              </Field>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{REPLIES.map(r => <button key={r} className="chip" style={{ height: 'auto', minHeight: 32, padding: '6px 12px', fontSize: 12, textAlign: 'left' }} onClick={() => setReply(r)}>{r}</button>)}</div>
              {order && left > 0 && can(user, 'refundSmall') && (
                <Field label="Refund (optional, ₹)" error={amtErr} hint={`${rupees(left)} can still be refunded on this order`}>
                  <input className={'input' + (amtErr ? ' bad' : '')} inputMode="numeric" value={refund} onChange={e => setRefund(e.target.value.replace(/\D/g, ''))} placeholder="0" />
                </Field>
              )}
            </>
          ) : <PinPad onOk={finish} />}
        </Modal>
      )}
    </div>
  );
}
