import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Icon, CompanyLogo, rupees, Empty } from '@foodhub/ui';
import { ORDER_HISTORY, byId, TAX_RATE } from '@foodhub/data';
import { useStore } from '../store.jsx';
import { TopBar } from '../components.jsx';

// Printable tax invoice. "Print / Save as PDF" uses the browser's print dialog.
export default function Invoice() {
  const { id } = useParams();
  const { orders, user } = useStore();
  const own = orders.find(o => o.id === id);
  const sample = ORDER_HISTORY.find(o => o.id === id);

  let rows, sub, discount = 0, tax, fee = 0, total, company = 0, pass = 0, you, date, payWith, cancelled = false;
  if (own) {
    rows = own.lines.map(l => [byId(l.id).name + (l.opts?.size === 'large' ? ' (Large)' : ''), l.qty, l.unit]);
    ({ subtotal: sub, discount, tax, fee, total, company, you } = own); pass = own.pass || 0;
    date = new Date(own.at); payWith = own.payWith; cancelled = own.status === 'cancelled';
  } else if (sample) {
    rows = sample.items.map(([d, q]) => [byId(d).name, q, byId(d).price]);
    sub = rows.reduce((s, r) => s + r[1] * r[2], 0); tax = sample.total - sub; total = sample.total; you = total; date = null; payWith = 'UPI';
  }

  if (!rows) {
    return (
      <div className="screen"><TopBar title="Invoice" />
        <Empty icon="receipt" title="Invoice not found" action={<Link to="/orders" className="btn btn-primary">Back to orders</Link>} />
      </div>
    );
  }
  const half = Math.round(tax / 2 * 100) / 100;

  return (
    <div className="screen">
      <div className="no-print"><TopBar title="Tax invoice" right={<button className="btn btn-primary" onClick={() => window.print()}><Icon name="print" size={16} />Print / PDF</button>} /></div>
      <div style={{ padding: '8px 16px 32px' }}>
        <article className="card invoice" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><CompanyLogo height={48} /><span className="tiny muted">Sigmanix Cafeteria · Tower A<br />GSTIN [GSTIN] · FSSAI [FSSAI number]</span></div>
            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ font: '800 16px var(--display)' }}>TAX INVOICE</b><span className="tiny muted">No. INV-{id.replace(/\D/g, '')}</span><span className="tiny muted">{date ? date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Earlier order'}</span></div>
          </div>
          {cancelled && <div className="notice bad"><Icon name="x" size={16} /><span>This order was cancelled and refunded. Keep this as a credit note.</span></div>}
          <div className="tiny muted">Billed to: <b style={{ color: 'var(--ink)' }}>{user?.name || 'Guest'}</b>{user?.phone ? ` · ${user.phone}` : ''} · Order #{id}</div>
          <table className="table" style={{ fontSize: 13 }}>
            <thead><tr><th scope="col">Item</th><th scope="col" style={{ textAlign: 'right' }}>Qty</th><th scope="col" style={{ textAlign: 'right' }}>Rate</th><th scope="col" style={{ textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>{rows.map(([n, q, u], i) => <tr key={i}><td>{n}</td><td style={{ textAlign: 'right' }}>{q}</td><td style={{ textAlign: 'right' }}>{rupees(u)}</td><td style={{ textAlign: 'right' }}>{rupees(q * u)}</td></tr>)}</tbody>
          </table>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, marginLeft: 'auto', width: '100%', maxWidth: 280 }}>
            <div className="item-row"><span className="muted">Subtotal</span><span>{rupees(sub)}</span></div>
            {discount > 0 && <div className="item-row"><span className="muted">Reward discount</span><span>−{rupees(discount)}</span></div>}
            <div className="item-row"><span className="muted">CGST {(TAX_RATE * 50).toFixed(1)}%</span><span>₹{half.toFixed(2)}</span></div>
            <div className="item-row"><span className="muted">SGST {(TAX_RATE * 50).toFixed(1)}%</span><span>₹{(tax - half).toFixed(2)}</span></div>
            {fee > 0 && <div className="item-row"><span className="muted">Express delivery</span><span>{rupees(fee)}</span></div>}
            <div className="item-row" style={{ font: '800 16px var(--display)', borderTop: '1px solid var(--line)', paddingTop: 8 }}><span>Total</span><span>{rupees(total)}</span></div>
            {company > 0 && <div className="item-row"><span className="muted">Paid by {own.companyName} (meal credit)</span><span>{rupees(company)}</span></div>}
            {pass > 0 && <div className="item-row"><span className="muted">Meal pass ({own.passName})</span><span>{rupees(pass)}</span></div>}
            {(you > 0 || (!company && !pass)) && <div className="item-row"><span className="muted">Paid by you · {payWith}</span><span>{rupees(you)}</span></div>}
          </div>
          <span className="tiny muted" style={{ textAlign: 'center' }}>This is a computer generated invoice. Tax rates to be confirmed by the cafeteria's CA.</span>
        </article>
      </div>
    </div>
  );
}
