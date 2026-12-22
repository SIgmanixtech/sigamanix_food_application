import React, { useState } from 'react';
import { Modal, CompanyLogo, Icon, rupees, Field, useToast, Stepper, Switch } from '@foodhub/ui';
import { TAX_RATE } from '@foodhub/data';
import { useAdmin } from '../store.jsx';
import { Chips, statusTag } from './shared.jsx';

export const MONTH = 'Dec';
export const MONTHS = [['Oct', 'October 2026'], ['Nov', 'November 2026'], ['Dec', 'December 2026']];

// Printable GST invoice for one company and month.
export function InvoiceDoc({ company, month, onClose, onSend, status }) {
  const label = MONTHS.find(m => m[0] === month)[1];
  const spent = month === MONTH ? company.spent : Math.round(company.spent * (month === 'Nov' ? 0.92 : 0.86));
  const taxable = Math.round(spent / (1 + TAX_RATE)), gst = spent - taxable;
  return (
    <Modal title={`Invoice · ${company.name}`} sub={label} onClose={onClose} width={620}
      footer={<><button className="btn" onClick={() => window.print()}><Icon name="print" size={16} />Print / PDF</button>{onSend && status !== 'Sent' && status !== 'Paid' && <button className="btn btn-primary" onClick={onSend}>Send to {company.name} finance</button>}</>}>
      <div className="card invoice-print" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><CompanyLogo height={44} /><span className="tiny muted">Sigmanix Cafeteria · Tower A · GSTIN [GSTIN]</span></span><span style={{ textAlign: 'right' }}><b>TAX INVOICE</b><br /><span className="tiny muted">INV-{company.id.toUpperCase()}-{month}-2026</span></span></div>
        <span className="small">Billed to <b>{company.name}</b> · {company.floor}</span>
        <table className="table" style={{ fontSize: 13 }}>
          <thead><tr><th>Description</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
          <tbody>
            <tr><td>Employee meal credit · {company.emp} employees</td><td style={{ textAlign: 'right' }}>{rupees(Math.round(taxable * 0.82))}</td></tr>
            <tr><td>Meeting catering</td><td style={{ textAlign: 'right' }}>{rupees(taxable - Math.round(taxable * 0.82))}</td></tr>
            <tr><td>CGST {(TAX_RATE * 50).toFixed(1)}%</td><td style={{ textAlign: 'right' }}>{rupees(Math.floor(gst / 2))}</td></tr>
            <tr><td>SGST {(TAX_RATE * 50).toFixed(1)}%</td><td style={{ textAlign: 'right' }}>{rupees(gst - Math.floor(gst / 2))}</td></tr>
            <tr><th>Total</th><th style={{ textAlign: 'right' }}>{rupees(spent)}</th></tr>
          </tbody>
        </table>
        <span className="tiny muted">Payment due in 15 days by NEFT. Tax rates to be confirmed by the cafeteria's CA.</span>
      </div>
    </Modal>
  );
}

// Allowance rules for one company, used by the cafeteria admin and by that company's HR.
export function AllowanceRules({ company }) {
  const { setCompanies, log } = useAdmin();
  const toast = useToast();
  const patch = (fn, msg) => { setCompanies(cs => cs.map(c => c.id === company.id ? fn(c) : c)); log(`${company.name}: ${msg}`); };
  return (
    <section className="card" style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h2 className="h2">Allowance rules · {company.name}</h2>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>Per employee, per day (₹)</b><span className="tiny muted">Employee pays the rest by UPI. Changes apply from tomorrow.</span></span>
        <Stepper value={company.amount} min={0} onChange={v => { const n = Math.max(0, Math.min(500, Math.round(v / 10) * 10)); if (n === company.amount) return; patch(c => ({ ...c, amount: n }), `allowance set to ${rupees(n)}`); }} />
      </div>
      <div className="label">Can be used for<Chips options={['Breakfast', 'Lunch', 'Snacks', 'Dinner']} value={company.windows} onChange={w => {
        if (company.windows.includes(w) && company.windows.length === 1) { toast('Keep at least one meal, or set the amount to ₹0 to pause credit', 'bad'); return; }
        patch(c => ({ ...c, windows: c.windows.includes(w) ? c.windows.filter(y => y !== w) : [...c.windows, w] }), `credit windows changed`);
      }} /></div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}><span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>Carry unused credit forward</b><span className="tiny muted">{company.carry ? 'On: unused credit rolls to the next day, up to 2× the daily amount' : 'Off: unused credit ends at midnight'}</span></span><Switch label="Carry unused credit forward" on={company.carry} onChange={v => patch(c => ({ ...c, carry: v }), `carry forward ${v ? 'on' : 'off'}`)} /></div>
      {company.amount === 0 && <div className="notice warn"><Icon name="alert" size={16} /><span>Meal credit is paused for everyone at {company.name}.</span></div>}
    </section>
  );
}

export function CateringList({ companyId, title = 'Catering requests', canDecide = true }) {
  const { catering, setCatering, companies, log } = useAdmin();
  const toast = useToast();
  const [declining, setDeclining] = useState(null);
  const [reason, setReason] = useState('');
  const list = catering.filter(r => !companyId || r.company === companyId);
  function decide(r, status, why = '') {
    setCatering(cs => cs.map(x => x.id === r.id ? { ...x, status, reason: why } : x));
    log(`${status} catering "${r.title}"${why ? `: ${why}` : ''}`);
    toast(status === 'Approved' ? `Approved · sent to the kitchen` : 'Declined · requester notified', status === 'Approved' ? 'ok' : 'info');
  }
  return (
    <section className="card" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="h2">{title}</h2>
      {!list.length && <span className="small muted">No requests</span>}
      {list.map(r => (
        <div key={r.id} style={{ border: '1px solid var(--line)', borderRadius: 16, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>{r.title}</b><span className="tiny muted">{r.sub} · by {r.by}{!companyId ? ` · ${companies.find(c => c.id === r.company)?.name}` : ''}</span></span><b>{rupees(r.amt)}</b></div>
          {r.status !== 'Pending'
            ? <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{statusTag(r.status)}{r.reason && <span className="tiny muted">{r.reason}</span>}</span>
            : canDecide
              ? <div style={{ display: 'flex', gap: 8 }}><button className="btn btn-primary" style={{ flex: 1, height: 36 }} onClick={() => decide(r, 'Approved')}>Approve</button><button className="btn btn-danger" style={{ flex: 1, height: 36 }} onClick={() => { setDeclining(r); setReason(''); }}>Decline</button></div>
              : statusTag('Pending')}
        </div>
      ))}
      {declining && (
        <Modal title="Decline this request?" sub={declining.title} onClose={() => setDeclining(null)}
          footer={<><button className="btn" onClick={() => setDeclining(null)}>Back</button><button className="btn btn-primary" style={{ background: 'var(--nonveg)', borderColor: 'var(--nonveg)' }} disabled={reason.trim().length < 4} onClick={() => { decide(declining, 'Declined', reason.trim()); setDeclining(null); }}>Decline</button></>}>
          <Field label="Reason for the requester"><input className="input" autoFocus value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Over the team budget this month" /></Field>
        </Modal>
      )}
    </section>
  );
}
