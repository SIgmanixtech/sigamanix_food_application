import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { DASH, HOURS } from '@foodhub/data';
import { rupees, Icon } from '@foodhub/ui';
import { statusTag } from './shared.jsx';
import { useAdmin } from '../store.jsx';

const SOURCES = [['Desk QR delivery', 38, 'var(--green)'], ['App pickup', 27, 'var(--saffron)'], ['Counter POS', 21, 'var(--mint)'], ['Table QR dine-in', 14, 'var(--coral)']];

export default function Dashboard() {
  const { orders, inventory, menu } = useAdmin();
  const [range, setRange] = useState('Today');
  const top = [...menu].sort((a, b) => b.sold - a.sold).slice(0, 5).map(m => [m.name, m.sold]);
  const topMax = top[0]?.[1] || 1;
  const alerts = [...inventory.filter(i => i.qty / i.par < 0.25).map(i => [`${i.name} stock low (${i.qty} ${i.unit} left)${i.po ? ' · PO sent' : ''}`, '/inventory']), ...orders.filter(o => o.status === 'Delayed').map(o => [`Order #${o.no} is delayed`, '/orders?q=' + o.no]), ...menu.filter(m => m.sold >= m.limit).map(m => [`${m.name} hit its daily limit`, '/menu?q=' + m.name])];
  const d = DASH[range];
  const max = Math.max(...d.bars), pi = d.bars.indexOf(max);
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><div className="seg">{Object.keys(DASH).map(r => <button key={r} className={r === range ? 'on' : ''} onClick={() => setRange(r)}>{r}</button>)}</div></div>
      <div className="kpis">
        {['Orders', 'Revenue', 'Avg prep time', 'Food wastage'].map((l, i) => (
          <div key={l} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span className="small muted">{l}</span><b style={{ font: '800 30px var(--display)' }}>{d.kpi[i]}</b><span className="tiny" style={{ color: 'var(--veg)', fontWeight: 600 }}>{d.delta[i]}</span></div>
        ))}
      </div>
      <div className="row">
        <section className="card" style={{ flex: '2 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h2 className="h2">Orders by hour</h2><span className="tiny muted">Peak {HOURS[pi]} – {HOURS[pi + 1]}</span></div>
          <div style={{ height: 200, display: 'flex', alignItems: 'flex-end', gap: 8 }} role="img" aria-label={`Orders per hour, peak at ${HOURS[pi]}`}>
            {d.bars.map((n, i) => (
              <div key={HOURS[i]} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
                <span style={{ fontSize: 11 }} className="muted">{n}</span>
                <div style={{ width: '100%', height: `${Math.max(3, Math.round(n / max * 82))}%`, borderRadius: '8px 8px 3px 3px', background: i === pi ? 'var(--saffron)' : n / max > .5 ? 'var(--green)' : '#8FBFA5', transition: 'height .5s' }} />
                <span style={{ fontSize: 11 }} className="muted">{HOURS[i]}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="card" style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">Where orders come from</h2>
          <div style={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden' }}>{SOURCES.map(([l, p, c]) => <div key={l} style={{ width: p + '%', background: c }} />)}</div>
          {SOURCES.map(([l, p, c]) => <div key={l} className="item-row" style={{ alignItems: 'center', gap: 8 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: c }} /><span style={{ flex: 1 }}>{l}</span><b>{p}%</b></div>)}
          <div style={{ background: alerts.length ? 'var(--saffron-soft)' : 'var(--good-bg)', borderRadius: 14, padding: 12, fontSize: 13, color: alerts.length ? 'var(--warn-fg)' : 'var(--good-fg)', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 4 }}><b>{alerts.length ? 'Alerts' : 'No alerts'}</b>{alerts.map(([t, to]) => <Link key={t} to={to} style={{ color: 'inherit', display: 'flex', gap: 6, alignItems: 'center' }}><Icon name="alert" size={13} />{t}</Link>)}</div>
        </section>
      </div>
      <div className="row">
        <section className="card" style={{ flex: '2 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h2 className="h2">Live orders</h2><Link to="/orders" className="small" style={{ fontWeight: 600 }}>See all orders →</Link></div>
          <div className="scroll-x"><table className="table">
            <thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col" style={{ textAlign: 'right' }}>Total</th></tr></thead>
            <tbody>{orders.filter(o => !['Completed', 'Cancelled'].includes(o.status)).slice(0, 5).map(o => <tr key={o.no}><th scope="row"><Link to={'/orders?q=' + o.no}>{o.no}</Link></th><td>{o.cust}</td><td>{o.type}</td><td>{statusTag(o.status)}</td><td style={{ textAlign: 'right', fontWeight: 600 }}>{rupees(o.total)}</td></tr>)}</tbody>
          </table></div>
        </section>
        <section className="card" style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">Top dishes today</h2>
          {top.map(([n, v]) => <div key={n} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}><div className="item-row"><span>{n}</span><b>{v}</b></div><div className="bar"><div style={{ width: v / topMax * 100 + '%', background: 'var(--saffron)' }} /></div></div>)}
        </section>
      </div>
    </>
  );
}
