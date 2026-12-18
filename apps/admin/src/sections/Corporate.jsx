import React, { useState } from 'react';
import { rupees, Modal, Field, useToast } from '@foodhub/ui';
import { useAdmin } from '../store.jsx';
import { useQuery, SearchNote } from './shared.jsx';
import { InvoiceDoc, AllowanceRules, CateringList, MONTH } from './corp-shared.jsx';

function AddCompany({ onClose }) {
  const { companies, setCompanies, setEmployees, log } = useAdmin();
  const toast = useToast();
  const [f, setF] = useState({ name: '', domain: '', floor: '', amount: '100' });
  const [tried, setTried] = useState(false);
  const dom = f.domain.trim().toLowerCase().replace(/^@/, '');
  const err = {
    name: f.name.trim().length < 3 ? 'Enter the company name' : companies.some(c => c.name.toLowerCase() === f.name.trim().toLowerCase()) ? 'Already added' : '',
    domain: !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dom) ? 'e.g. company.com' : ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'rediffmail.com'].includes(dom) ? 'Personal e-mail domains are not allowed: anyone could claim credit' : companies.some(c => c.domain === dom) ? 'Another company uses this domain' : '',
    amount: !(+f.amount >= 0 && +f.amount <= 500) ? '₹0 to ₹500' : ''
  };
  function save() {
    setTried(true);
    if (Object.values(err).some(Boolean)) return;
    const name = f.name.trim(), id = name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 6) + Date.now().toString().slice(-3);
    setCompanies(cs => [...cs, { id, name, ini: name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), floor: f.floor.trim() || '—', emp: 0, spent: 0, amount: +f.amount, team: [], tint: '#E6E1F7', domain: dom, windows: ['Lunch', 'Snacks'], carry: false, active: true }]);
    setEmployees(e => ({ ...e, [id]: [] }));
    log(`Added company ${name} (@${dom})`); toast(`${name} added. Employees with @${dom} can now link their e-mail.`);
    onClose();
  }
  const e = k => (tried ? err[k] : '');
  return (
    <Modal title="Add a company" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Add company</button></>}>
      <Field label="Company name" error={e('name')}><input className="input" autoFocus value={f.name} onChange={x => setF(v => ({ ...v, name: x.target.value }))} /></Field>
      <Field label="Work e-mail domain" error={e('domain')} hint="Only people who verify an e-mail at this domain get meal credit"><input className="input" value={f.domain} onChange={x => setF(v => ({ ...v, domain: x.target.value }))} placeholder="company.com" /></Field>
      <div style={{ display: 'flex', gap: 10 }}>
        <Field label="Floor(s)" style={{ flex: 1 }}><input className="input" value={f.floor} onChange={x => setF(v => ({ ...v, floor: x.target.value }))} placeholder="Floor 5" /></Field>
        <Field label="Credit per day (₹)" style={{ flex: 1 }} error={e('amount')}><input className="input" inputMode="numeric" value={f.amount} onChange={x => setF(v => ({ ...v, amount: x.target.value.replace(/\D/g, '') }))} /></Field>
      </div>
    </Modal>
  );
}

export default function Corporate() {
  const toast = useToast();
  const q = useQuery();
  const { companies, employees, invoices, setInvoices, log } = useAdmin();
  const list = companies.filter(c => !q || c.name.toLowerCase().includes(q));
  const [sel, setSel] = useState((list[0] || companies[0]).id);
  const [inv, setInv] = useState(false);
  const [adding, setAdding] = useState(false);
  const c = companies.find(x => x.id === sel) || companies[0];
  const tMax = Math.max(1, ...c.team.map(t => t[1]));
  const status = id => invoices[`${id}-${MONTH}`] || 'Due';

  return (
    <>
      <section className="card scroll-x">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}><SearchNote q={q} count={list.length} /><button className="btn btn-primary" style={{ marginLeft: 'auto' }} onClick={() => setAdding(true)}>+ Add company</button></div>
        <table className="table">
          <thead><tr><th scope="col" style={{ width: '28%' }}>Company</th><th scope="col" style={{ textAlign: 'right' }}>Employees</th><th scope="col">Allowance</th><th scope="col" style={{ textAlign: 'right' }}>Spent this month</th><th scope="col">Invoice</th></tr></thead>
          <tbody>
            {list.map(x => {
              const s = status(x.id);
              return (
                <tr key={x.id} className={'click' + (x.id === sel ? ' sel' : '')} onClick={() => setSel(x.id)} tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') setSel(x.id); }}>
                  <th scope="row"><span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ width: 34, height: 34, borderRadius: 10, background: x.tint, font: '800 14px var(--display)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{x.ini}</span><span style={{ display: 'flex', flexDirection: 'column' }}><b>{x.name}</b><span className="tiny muted" style={{ fontWeight: 400 }}>{x.floor} · @{x.domain}</span></span></span></th>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{(employees[x.id] || []).filter(e => e.active).length || x.emp}</td><td>{x.amount ? `${rupees(x.amount)}/day · ${x.windows.join(' & ').toLowerCase()}` : <span className="tag warn">Paused</span>}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{rupees(x.spent)}</td>
                  <td><span className={'tag ' + (s === 'Sent' ? 'good' : s === 'Paid' ? 'plain' : 'warn')}>{s === 'Due' ? 'Due 31 Dec' : s}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <div className="row">
        <AllowanceRules company={c} />
        <section className="card" style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">Spend by team</h2>
          {!c.team.length && <span className="small muted">No spend yet this month</span>}
          {c.team.map(([n, a]) => <div key={n} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}><div className="item-row"><span>{n}</span><b>{rupees(a)}</b></div><div className="bar"><div style={{ width: a / tMax * 100 + '%', background: 'var(--green)' }} /></div></div>)}
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8, borderTop: '1px solid var(--cream-2)' }}>
            <div className="item-row" style={{ font: '800 19px var(--display)' }}><span>December total</span><span>{rupees(c.spent)}</span></div>
            <button className={'btn ' + (status(c.id) === 'Due' ? 'btn-saffron' : '')} style={{ height: 46 }} disabled={!c.spent} onClick={() => setInv(true)}>{status(c.id) === 'Due' ? 'Generate GST invoice' : `Invoice ${status(c.id).toLowerCase()} · view`}</button>
          </div>
        </section>
        <CateringList />
      </div>
      {inv && <InvoiceDoc company={c} month={MONTH} status={status(c.id)} onClose={() => setInv(false)} onSend={() => { setInvoices(x => ({ ...x, [`${c.id}-${MONTH}`]: 'Sent' })); log(`Sent ${MONTH} invoice to ${c.name}`); toast(`Invoice sent to ${c.name} finance`); setInv(false); }} />}
      {adding && <AddCompany onClose={() => setAdding(false)} />}
    </>
  );
}
