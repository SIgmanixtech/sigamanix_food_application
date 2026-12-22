import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Icon, rupees, Modal, Empty, useToast } from '@foodhub/ui';
import { subscribeOrder, api } from '@foodhub/api';
import { useStore } from '../store.jsx';

const FLOWS = {
  desk: {
    steps: [['Order placed', o => `Paid by ${o.payWith}`], ['Accepted by kitchen', () => 'Sent to the right stations'], ['Preparing', () => 'Your food is on the stove'], ['Packed & ready', () => 'Waiting for the floor run'], ['On the floor run', () => 'Ravi is heading to your floor'], ['Delivered', () => 'Enjoy your meal']],
    heads: ['Order received', 'Kitchen has it', 'Your food is sizzling', 'Packed and waiting for the run', 'On its way to you', 'Delivered. Enjoy!']
  },
  pickup: {
    steps: [['Order placed', o => `Paid by ${o.payWith}`], ['Accepted by kitchen', () => 'Sent to the right stations'], ['Preparing', () => 'Your food is on the stove'], ['Ready at counter 2', () => 'Show your pickup code'], ['Collected', () => 'Enjoy your meal']],
    heads: ['Order received', 'Kitchen has it', 'Your food is sizzling', 'Ready! Come to counter 2', 'Collected. Enjoy!']
  },
  dine: {
    steps: [['Order placed', o => `Paid by ${o.payWith}`], ['Accepted by kitchen', () => 'Sent to the right stations'], ['Preparing', () => 'Your food is on the stove'], ['Served', () => 'Enjoy your meal']],
    heads: ['Order received', 'Kitchen has it', 'Your food is sizzling', 'Served. Enjoy!']
  }
};

function Visual({ stage, last, mode }) {
  if (stage === last) {
    return (
      <div style={{ width: 150, height: 120, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {['#FDBA4D', '#8FD3A8', '#E8634A'].map((c, i) => <span key={c} className="tr-fall" style={{ animationDelay: `${i * 0.4}s`, position: 'absolute', left: 20 + i * 50, top: 0, width: 8, height: 12, background: c }} />)}
        <div className="pop" style={{ width: 76, height: 76, borderRadius: 38, background: 'var(--veg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={40} color="#fff" stroke={3} /></div>
      </div>
    );
  }
  if (stage === 3) return <svg className="pop" width="110" height="120" viewBox="0 0 110 120" role="img" aria-label="Packed bag"><path d="M18 40h74l-6 74H24z" fill="#FDBA4D" /><path d="M38 40V30a17 17 0 0 1 34 0v10" fill="none" stroke="#F4F1E8" strokeWidth="5" /><text x="55" y="86" textAnchor="middle" fontFamily="Bricolage Grotesque" fontWeight="800" fontSize="18" fill="#1E2A22">FH</text></svg>;
  if (stage === 4 && mode === 'desk') {
    return (
      <div style={{ width: 150, height: 110, position: 'relative' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 16, height: 2, background: 'repeating-linear-gradient(90deg,#A9BFB2 0 6px,transparent 6px 12px)' }} />
        <div className="tr-walk" style={{ position: 'absolute', left: 55, bottom: 18 }}><svg width="40" height="62" viewBox="0 0 40 62" role="img" aria-label="Runner on the way"><circle cx="20" cy="10" r="8" fill="#F4F1E8" /><rect x="10" y="20" width="20" height="24" rx="8" fill="#FDBA4D" /><path d="M14 44l-4 16M26 44l4 16" stroke="#F4F1E8" strokeWidth="5" strokeLinecap="round" /></svg></div>
      </div>
    );
  }
  return (
    <svg width="150" height="120" viewBox="0 0 150 120" role="img" aria-label="Food cooking in a pan">
      <circle className="tr-bub" cx="58" cy="62" r="5" fill="#FDBA4D" /><circle className="tr-bub" style={{ animationDelay: '.5s' }} cx="78" cy="58" r="4" fill="#FDBA4D" /><circle className="tr-bub" style={{ animationDelay: '.9s' }} cx="96" cy="62" r="5" fill="#FDBA4D" />
      <g className={stage >= 2 ? 'tr-shake' : ''}><ellipse cx="76" cy="84" rx="50" ry="14" fill="#2B5A47" /><path d="M26 84c0 16 22 26 50 26s50-10 50-26" fill="#1E2A22" /><path d="M126 86l22-6" stroke="#1E2A22" strokeWidth="7" strokeLinecap="round" /><ellipse cx="76" cy="82" rx="38" ry="8" fill="#E3A447" /></g>
    </svg>
  );
}

function RateBox({ order }) {
  const { rateOrder } = useStore();
  return (
    <div className="card pop" style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center', textAlign: 'center' }}>
      <b style={{ font: '700 16px var(--display)' }}>{order.rating ? 'Thanks for rating!' : 'How was your food?'}</b>
      <span style={{ display: 'flex', gap: 4 }}>
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} aria-label={`Rate ${n} of 5`} onClick={() => rateOrder(order.id, n)} style={{ border: 0, background: 'none', padding: 4, color: n <= (order.rating || 0) ? 'var(--saffron-line)' : 'var(--line-2)' }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" /></svg>
          </button>
        ))}
      </span>
      {order.rating > 0 && order.rating <= 2 && <Link to={'/help?order=' + order.id} className="small" style={{ fontWeight: 600 }}>Tell us what went wrong →</Link>}
    </div>
  );
}

export default function Track() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { orders, advance, cancelOrder } = useStore();
  const order = orders.find(o => o.id === id);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => subscribeOrder(id, () => {}), [id]);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []);

  if (!order) {
    return (
      <div className="screen">
        <div className="topbar"><Link to="/orders" aria-label="Back" className="iconbtn"><Icon name="back" /></Link><h1 className="h1" style={{ fontSize: 24 }}>Order #{id}</h1></div>
        <Empty icon="receipt" title="We could not find this order" text="It may have been placed on another phone. Your recent orders are in Orders." action={<Link to="/orders" className="btn btn-primary">Go to my orders</Link>} />
      </div>
    );
  }

  const flow = FLOWS[order.mode] || FLOWS.desk;
  const last = flow.steps.length - 1;
  const cancelled = order.status === 'cancelled';
  const stage = cancelled ? 0 : order.status === 'done' ? last : order.stage;
  const secsLeft = Math.max(0, Math.round(order.eta * 60 - (Date.now() - order.at) / 1000));
  const m = Math.floor(secsLeft / 60), s = secsLeft % 60;
  const circ = 364;
  const off = Math.round(circ * (1 - (stage + 1) / (last + 1)));

  async function doCancel() {
    setBusy(true);
    try {
      await api.cancelOrder(order.id);
      if (cancelOrder(order.id)) toast('Order cancelled. Full refund on its way.');
      else toast('The kitchen has already started on this order, so it cannot be cancelled.', 'bad');
    } catch (e) { toast(e.message, 'bad'); }
    setBusy(false); setAsking(false);
  }

  return (
    <div className="screen wide track-layout">
      <div className="track-hero" style={{ background: cancelled ? '#5B665F' : 'var(--green)', color: 'var(--on-dark)', padding: '18px 20px 26px', borderRadius: '0 0 32px 32px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button onClick={() => nav('/orders')} aria-label="Back to orders" className="iconbtn" style={{ background: 'rgba(244,241,232,.12)', border: 0, color: 'var(--on-dark)' }}><Icon name="back" /></button>
          <span className="small" style={{ color: 'var(--on-dark-2)' }}>Order #{order.id} · {order.slotLabel}</span>
        </div>
        {cancelled ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 0' }}>
            <Icon name="x" size={40} />
            <div style={{ font: '800 24px/1.2 var(--display)' }}>{order.cancelledBy === 'cafeteria' ? 'The cafeteria cancelled this order' : 'Order cancelled'}</div>
            <span className="small" style={{ color: 'var(--on-dark-2)' }}>{order.you > 0 ? `${rupees(order.you)} goes back to your ${order.payWith} in 3–5 working days.` : ''}{order.company ? ` ${rupees(order.company)} meal credit is back in today's balance.` : ''}{order.pass ? ' The meal is back on your meal pass.' : ''}</span>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              <div style={{ position: 'relative', width: 132, height: 132, flex: 'none' }}>
                <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="58" fill="none" stroke="rgba(244,241,232,.15)" strokeWidth="10" /><circle cx="66" cy="66" r="58" fill="none" stroke="#FDBA4D" strokeWidth="10" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={off} transform="rotate(-90 66 66)" style={{ transition: 'stroke-dashoffset .8s' }} /></svg>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ font: '800 28px var(--display)', fontVariantNumeric: 'tabular-nums' }}>{stage === last ? 'Done' : secsLeft ? `${m}:${String(s).padStart(2, '0')}` : 'Soon'}</span>
                  <span style={{ fontSize: 11, color: 'var(--on-dark-2)' }}>{stage === last ? flow.steps[last][0].toLowerCase() : secsLeft ? 'min left' : 'almost there'}</span>
                </div>
              </div>
              <div style={{ flex: 1, height: 120, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}><Visual stage={stage} last={last} mode={order.mode} /></div>
            </div>
            <div style={{ font: '800 22px/1.2 var(--display)' }} aria-live="polite">{flow.heads[stage]}</div>
          </>
        )}
      </div>

      <div className="track-body" style={{ padding: '18px 20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {!cancelled && (
          <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {flow.steps.map(([l, sub], i) => {
              const done = i < stage || stage === last, cur = i === stage && stage !== last;
              return (
                <li key={l} style={{ display: 'flex', gap: 14, minHeight: 44 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 22 }}>
                    <span className={cur ? 'pulse' : ''} style={{ width: 20, height: 20, borderRadius: 10, flex: 'none', background: done ? 'var(--veg)' : cur ? 'var(--saffron)' : '#fff', border: `2px solid ${done ? 'var(--veg)' : cur ? 'var(--saffron-line)' : 'var(--line-2)'}` }} />
                    {i < last && <span style={{ flex: 1, width: 2, background: done ? 'var(--veg)' : 'var(--line)' }} />}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingBottom: 12 }}>
                    <span style={{ fontWeight: 600, fontSize: 15, color: done || cur ? 'var(--ink)' : 'var(--muted)' }}>{l}</span>
                    <span className="tiny muted">{done || cur ? sub(order) : 'Coming up'}</span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {!cancelled && stage < last && (
          <div style={{ display: 'flex', gap: 10 }}>
            <div className="card" style={{ flex: 1, padding: 14 }}>
              <div className="tiny muted">{order.mode === 'desk' ? 'Delivery code' : order.mode === 'pickup' ? 'Pickup code' : 'Order number'}</div>
              <div style={{ font: '800 24px var(--display)', letterSpacing: order.mode === 'dine' ? 0 : 6 }}>{order.mode === 'dine' ? order.id.replace('FH-', '#') : order.code}</div>
              <div style={{ fontSize: 11 }} className="muted">{order.mode === 'desk' ? 'Share only with the runner' : order.mode === 'pickup' ? 'Show it at counter 2' : 'Shown on the pickup screen'}</div>
            </div>
            <div className="card" style={{ flex: 1, padding: 14 }}>
              <div className="tiny muted">{order.mode === 'pickup' ? 'Collect from' : order.mode === 'dine' ? 'Serving at' : 'Delivering to'}</div>
              <div style={{ font: '700 17px var(--display)' }}>{order.where.split(' · ')[0]}</div>
              <div style={{ fontSize: 11 }} className="muted">{order.you > 0 ? `Paid ${rupees(order.you)}` : order.payWith}{order.company && order.you > 0 ? ` + ${rupees(order.company)} credit` : ''}{order.pass && order.you > 0 ? ` + pass` : ''}</div>
            </div>
          </div>
        )}

        {!cancelled && order.refunded > 0 && <div className="notice good"><Icon name="check" size={16} /><span>The cafeteria refunded {rupees(order.refunded)} on this order. It reaches your {order.payWith} in 3–5 working days.</span></div>}
        {stage === last && !cancelled && <RateBox order={order} />}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {!cancelled && order.status === 'active' && order.stage === 0 && <button className="btn btn-danger" style={{ flex: 1 }} onClick={() => setAsking(true)}><Icon name="x" size={16} />Cancel order</button>}
          <Link to={'/help?order=' + order.id} className="btn" style={{ flex: 1 }}><Icon name="help" size={16} />Help</Link>
          <Link to={'/invoice/' + order.id} className="btn" style={{ flex: 1 }}><Icon name="receipt" size={16} />Invoice</Link>
        </div>
        {!cancelled && order.status === 'active' && order.stage === 0 && <span className="tiny muted" style={{ textAlign: 'center', marginTop: -4 }}>You can cancel for a full refund until the kitchen accepts the order.</span>}

        {!cancelled && order.status === 'active' && order.stage === 0 && <span className="tiny muted" style={{ textAlign: 'center' }}>Waiting for the kitchen to accept. Open the staff kitchen screen (PIN 2222) to accept it, or use the demo button.</span>}
        {!cancelled && order.status === 'active' && (
          <button className="btn" style={{ borderStyle: 'dashed', borderColor: 'var(--green)', color: 'var(--green)' }} onClick={() => advance(order.id)}>Demo: do the kitchen's next step</button>
        )}
      </div>

      {asking && (
        <Modal title="Cancel this order?" sub={`#${order.id} · ${rupees(order.total)}`} onClose={() => setAsking(false)}
          footer={<><button className="btn" onClick={() => setAsking(false)}>Keep order</button><button className="btn btn-primary" style={{ background: 'var(--nonveg)', borderColor: 'var(--nonveg)' }} disabled={busy} onClick={doCancel}>{busy ? 'Cancelling…' : 'Yes, cancel'}</button></>}>
          <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>The kitchen has not started yet, so you get everything back: {order.you > 0 ? `${rupees(order.you)} to your ${order.payWith}` : ''}{order.company ? `${order.you > 0 ? ' and ' : ''}${rupees(order.company)} meal credit` : ''}{order.pass ? `${order.you > 0 || order.company ? ' and ' : ''}the meal on your pass` : ''}.</p>
        </Modal>
      )}
    </div>
  );
}
