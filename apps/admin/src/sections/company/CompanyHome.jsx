import React from 'react';
import { Link } from 'react-router-dom';
import { rupees, Icon } from '@foodhub/ui';
import { useAdmin } from '../../store.jsx';
import { MONTH } from '../corp-shared.jsx';

export default function CompanyHome() {
  const { user, companies, employees, catering, invoices } = useAdmin();
  const c = companies.find(x => x.id === user.company);
  const emps = employees[c.id] || [];
  const pending = catering.filter(r => r.company === c.id && r.status === 'Pending');
  const tMax = Math.max(1, ...c.team.map(t => t[1]));
  const inv = invoices[`${c.id}-${MONTH}`] || 'Due';
  const kpis = [['Employees with credit', emps.filter(e => e.active).length, '/employees'], ['Credit per day', c.amount ? rupees(c.amount) : 'Paused', '/employees'], ['Spent in December', rupees(c.spent), '/invoices'], ['Waiting for approval', pending.length, '/approvals']];
  return (
    <>
      <div className="kpis">
        {kpis.map(([l, v, to]) => <Link key={l} to={to} className="card lift" style={{ display: 'flex', flexDirection: 'column', gap: 6, textDecoration: 'none', color: 'var(--ink)' }}><span className="small muted">{l}</span><b style={{ font: '800 30px var(--display)' }}>{v}</b></Link>)}
      </div>
      {pending.length > 0 && <Link to="/approvals" className="notice warn" style={{ textDecoration: 'none' }}><Icon name="calendar" size={16} /><span style={{ flex: 1 }}>{pending.length} meeting food request{pending.length > 1 ? 's' : ''} waiting for you</span><b>Review →</b></Link>}
      <div className="row">
        <section className="card" style={{ flex: '2 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">Spend by team · December</h2>
          {!c.team.length && <span className="small muted">No spend yet</span>}
          {c.team.map(([n, a]) => <div key={n} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}><div className="item-row"><span>{n}</span><b>{rupees(a)}</b></div><div className="bar"><div style={{ width: a / tMax * 100 + '%', background: 'var(--green)' }} /></div></div>)}
        </section>
        <section className="card" style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="h2">Your plan</h2>
          <div className="item-row"><span className="muted">E-mail domain</span><b>@{c.domain}</b></div>
          <div className="item-row"><span className="muted">Credit works for</span><b>{c.windows.join(', ')}</b></div>
          <div className="item-row"><span className="muted">Unused credit</span><b>{c.carry ? 'Carries forward' : 'Ends at midnight'}</b></div>
          <div className="item-row"><span className="muted">December invoice</span><b>{inv === 'Due' ? 'Due 31 Dec' : inv}</b></div>
          <span className="tiny muted" style={{ marginTop: 6 }}>Only employees who verify an @{c.domain} e-mail in the FoodHub app get credit, and only while they are active below.</span>
        </section>
      </div>
    </>
  );
}
