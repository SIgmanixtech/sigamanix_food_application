import React, { useState } from 'react';
import { REPORTS } from '@foodhub/data';
import { Icon, downloadCsv, useToast } from '@foodhub/ui';

const QUAD = [['Stars · keep', 'Masala Dosa, Chicken Biryani', 'good'], ['Workhorses · raise price', 'Masala Chai, Idli Vada', 'warn'], ['Puzzles · promote', 'Chilli Paneer, Lime Soda', 'info'], ['Rethink · rework', 'Veg Fried Rice', 'bad']];
const PAY = [['UPI', 46, 'var(--green)'], ['Meal credit', 31, 'var(--saffron)'], ['Cash', 14, 'var(--mint)'], ['Card', 9, 'var(--coral)']];

export default function Reports() {
  const [month, setMonth] = useState('December');
  const r = REPORTS[month];
  const toast = useToast();
  function exportCsv() {
    downloadCsv(`foodhub-report-${month.toLowerCase()}-2026.csv`, [
      ['FoodHub report', month + ' 2026'], [],
      ['Metric', 'Value'], ...r.kpi, [],
      ['Tax item', 'Amount', 'Invoices'], ['Taxable sales', r.tax[0], r.tax[4]], ['CGST', r.tax[1], ''], ['SGST', r.tax[2], ''], ['Corporate invoices', r.tax[3], 4], [],
      ['Payment method', 'Share'], ...PAY.map(([n, p]) => [n, p + '%']), [],
      ['Menu group', 'Dishes'], ...QUAD.map(([t, d]) => [t, d])
    ]);
    toast('Report downloaded. It opens in Excel.');
  }
  return (
    <>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="seg">{Object.keys(REPORTS).map(m => <button key={m} className={m === month ? 'on' : ''} onClick={() => setMonth(m)}>{m}</button>)}</div>
        <span className="no-print" style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}><button className="btn" onClick={exportCsv}><Icon name="download" size={16} />Export Excel</button><button className="btn" onClick={() => window.print()}><Icon name="print" size={16} />Export PDF</button></span>
      </div>
      <div className="kpis">{r.kpi.map(([l, v]) => <div key={l} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span className="small muted">{l}</span><b style={{ font: '800 28px var(--display)' }}>{v}</b></div>)}</div>
      <div className="row">
        <section className="card" style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">Menu engineering</h2>
          <span className="small muted" style={{ marginTop: -6 }}>Popularity against profit per plate</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 8 }}>
            {QUAD.map(([t, d, tone]) => <div key={t} style={{ background: `var(--${tone}-bg)`, borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 4 }}><b style={{ font: '700 15px var(--display)', color: `var(--${tone}-fg)` }}>{t}</b><span className="small">{d}</span></div>)}
          </div>
        </section>
        <section className="card" style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">Tax summary · {month}</h2>
          <div className="scroll-x"><table className="table">
            <thead><tr><th scope="col">Item</th><th scope="col" style={{ textAlign: 'right' }}>Amount</th><th scope="col" style={{ textAlign: 'right' }}>Invoices</th></tr></thead>
            <tbody>
              <tr><th scope="row">Taxable sales</th><td style={{ textAlign: 'right' }}>{r.tax[0]}</td><td style={{ textAlign: 'right' }}>{r.tax[4]}</td></tr>
              <tr><th scope="row">CGST</th><td style={{ textAlign: 'right' }}>{r.tax[1]}</td><td style={{ textAlign: 'right' }}>—</td></tr>
              <tr><th scope="row">SGST</th><td style={{ textAlign: 'right' }}>{r.tax[2]}</td><td style={{ textAlign: 'right' }}>—</td></tr>
              <tr><th scope="row">Corporate invoices</th><td style={{ textAlign: 'right' }}>{r.tax[3]}</td><td style={{ textAlign: 'right' }}>4</td></tr>
            </tbody>
          </table></div>
          <span className="tiny muted">Tax rates to be confirmed with your CA.</span>
        </section>
        <section className="card" style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">How people paid</h2>
          {PAY.map(([n, p, c]) => <div key={n} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}><div className="item-row"><span>{n}</span><b>{p}%</b></div><div className="bar"><div style={{ width: p + '%', background: c }} /></div></div>)}
        </section>
      </div>
    </>
  );
}
