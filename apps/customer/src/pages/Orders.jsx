import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon, Plate, rupees, Empty, Modal, useToast } from '@foodhub/ui';
import { ORDER_HISTORY, byId, isAvailable, dishName } from '@foodhub/data';
import { useStore } from '../store.jsx';
import { BottomNav } from '../components.jsx';

function Stars({ value, onRate }) {
  return (
    <span style={{ display: 'flex', gap: 2 }} aria-label={`Rated ${value || 0} of 5`}>
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} aria-label={`Rate ${n}`} onClick={() => onRate(n)} style={{ border: 0, background: 'none', padding: 2, color: n <= value ? 'var(--saffron-line)' : 'var(--line-2)' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" /></svg>
        </button>
      ))}
    </span>
  );
}

const MODE_LABEL = { desk: 'Desk delivery', pickup: 'Pickup', dine: 'Dine-in' };
const when = ts => {
  const d = new Date(ts), today = new Date();
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === today.toDateString() ? `Today, ${time}` : `${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
};

export default function Orders() {
  const nav = useNavigate();
  const toast = useToast();
  const { orders, addLine, rateOrder, known, user, lang } = useStore();
  const [sampleRatings, setSampleRatings] = useState(Object.fromEntries(ORDER_HISTORY.map(o => [o.id, o.rated])));
  const [invoices, setInvoices] = useState(false);
  const active = orders.filter(o => o.status === 'active');

  // Own finished orders first, then (for the demo account) older sample orders.
  const past = [
    ...orders.filter(o => o.status !== 'active').map(o => ({ id: o.id, items: Object.entries(o.lines.reduce((a, l) => ({ ...a, [l.id]: (a[l.id] || 0) + l.qty }), {})), total: o.total, date: when(o.at), mode: MODE_LABEL[o.mode], rating: o.rating || 0, cancelled: o.status === 'cancelled', own: true })),
    ...(known ? ORDER_HISTORY.map(o => ({ ...o, rating: sampleRatings[o.id], own: false })) : [])
  ];

  function reorder(items) {
    let added = 0; const skipped = [];
    items.forEach(([id, q]) => { const d = byId(id); if (!isAvailable(d)) { skipped.push(d.name); return; } added += addLine(id, q); });
    if (skipped.length) toast(`${skipped.join(', ')} ${skipped.length === 1 ? 'is' : 'are'} sold out today, so we left ${skipped.length === 1 ? 'it' : 'them'} out.`, 'info');
    if (added) nav('/cart'); else if (!skipped.length) toast('Nothing could be added', 'bad');
  }

  return (
    <div className="screen with-nav wide">
      <div className="topbar" style={{ justifyContent: 'space-between' }}><h1 className="h1">Your orders</h1>
        {past.some(o => !o.cancelled) && <button className="btn desk-only" onClick={() => setInvoices(true)}><Icon name="receipt" size={18} />GST invoices</button>}</div>
      <div style={{ padding: '8px 16px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {active.length > 0 && <div className="order-grid">
        {active.map(a => (
          <Link key={a.id} to={'/track/' + a.id} className="rise" style={{ background: 'var(--green)', color: 'var(--on-dark)', borderRadius: 20, padding: 16, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="pulse" style={{ width: 12, height: 12, borderRadius: 6, background: 'var(--saffron)', flex: 'none' }} />
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <b style={{ font: '700 17px var(--display)' }}>#{a.id} {['is placed', 'is accepted', 'is being prepared', 'is packed', 'is on the floor run'][a.stage] || 'is on its way'}</b>
              <span className="tiny" style={{ color: 'var(--on-dark-2)' }}>{a.lines.reduce((s, l) => s + l.qty, 0)} {a.lines.reduce((s, l) => s + l.qty, 0) === 1 ? 'dish' : 'dishes'} · {rupees(a.total)} · {a.slotLabel}</span>
            </span>
            <span className="btn btn-saffron" style={{ height: 40 }}>Track</span>
          </Link>
        ))}
        </div>}

        <h2 className="h2" style={{ marginTop: 4 }}>Earlier orders</h2>
        {!past.length && <Empty icon="receipt" title="No orders yet" text={user ? 'Your past orders will show up here, with one-tap reorder.' : 'Guest orders stay on this phone. Log in to keep them everywhere.'} action={<Link to="/home" className="btn btn-primary">Order something</Link>} />}
        <div className="order-grid">
        {past.map(o => {
          const first = byId(o.items[0][0]);
          return (
            <div key={o.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, opacity: o.cancelled ? .7 : 1 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Plate c1={first.c1} c2={first.c2} size={48} />
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <b style={{ fontSize: 15 }}>{o.items.map(([id, q]) => `${q}× ${dishName(byId(id), lang)}`).join(', ')}</b>
                  <span className="tiny muted">{o.date} · {o.mode} · #{o.id}</span>
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}><b style={{ textDecoration: o.cancelled ? 'line-through' : 'none' }}>{rupees(o.total)}</b>{o.cancelled && <span className="tag bad">Cancelled</span>}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderTop: '1px solid var(--cream-2)', paddingTop: 10 }}>
                {o.cancelled
                  ? <span className="tiny muted">Refunded in full</span>
                  : <span style={{ display: 'flex', alignItems: 'center', gap: 6 }} className="tiny muted">{o.rating ? 'Your rating' : 'Rate this order'}<Stars value={o.rating} onRate={n => (o.own ? rateOrder(o.id, n) : setSampleRatings(r => ({ ...r, [o.id]: n })))} /></span>}
                <button className="btn" style={{ height: 38, borderColor: 'var(--green)', color: 'var(--green)' }} onClick={() => reorder(o.items)}><Icon name="plus" size={16} />Reorder</button>
              </div>
            </div>
          );
        })}
        </div>
        {past.some(o => !o.cancelled) && <button className="btn mobile-only" style={{ alignSelf: 'center' }} onClick={() => setInvoices(true)}><Icon name="receipt" size={18} />Download GST invoices</button>}
      </div>

      {invoices && (
        <Modal title="GST invoices" sub="Open one to print or save it as PDF" onClose={() => setInvoices(false)}>
          {past.filter(o => !o.cancelled).map(o => (
            <Link key={o.id} to={'/invoice/' + o.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: '#fff', border: '1px solid var(--line)', borderRadius: 14, textDecoration: 'none', color: 'var(--ink)' }}>
              <Icon name="receipt" color="var(--green)" /><span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>#{o.id}</b><span className="tiny muted">{o.date}</span></span><b>{rupees(o.total)}</b><Icon name="arrowRight" size={16} color="var(--muted)" />
            </Link>
          ))}
        </Modal>
      )}
      <BottomNav />
    </div>
  );
}
