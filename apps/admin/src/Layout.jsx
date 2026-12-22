import React, { useState } from 'react';
import { NavLink, useParams, Navigate, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Icon, Logo, ByCompany } from '@foodhub/ui';
import { ADMIN_ROLE_SECTIONS } from '@foodhub/data';
import { useAdmin } from './store.jsx';
import Dashboard from './sections/Dashboard.jsx';
import Orders from './sections/Orders.jsx';
import Complaints from './sections/Complaints.jsx';
import Menu from './sections/Menu.jsx';
import Inventory from './sections/Inventory.jsx';
import Staff from './sections/Staff.jsx';
import Corporate from './sections/Corporate.jsx';
import Passes from './sections/Passes.jsx';
import Reports from './sections/Reports.jsx';
import Settings from './sections/Settings.jsx';
import CompanyHome from './sections/company/CompanyHome.jsx';
import Employees from './sections/company/Employees.jsx';
import Approvals from './sections/company/Approvals.jsx';
import Invoices from './sections/company/Invoices.jsx';

export const SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid', sub: 'Live view of today · sample data', C: Dashboard },
  { id: 'orders', label: 'Orders', icon: 'receipt', sub: 'Every order from app, table QR, counter and corporate', C: Orders },
  { id: 'complaints', label: 'Complaints', icon: 'help', sub: 'Tickets raised by customers in the app', C: Complaints },
  { id: 'menu', label: 'Menu', icon: 'dine', sub: 'Dishes, prices, daily limits and serving times', C: Menu },
  { id: 'inventory', label: 'Inventory', icon: 'box', sub: 'Ingredients, suppliers and wastage', C: Inventory },
  { id: 'staff', label: 'Staff', icon: 'users', sub: 'Team, shifts and permissions', C: Staff },
  { id: 'corporate', label: 'Corporate accounts', icon: 'building', sub: 'Companies giving employees meal credit · sample data', C: Corporate },
  { id: 'passes', label: 'Meal passes', icon: 'ticket', sub: 'Monthly plans customers buy, and who is on one', C: Passes },
  { id: 'reports', label: 'Reports', icon: 'chart', sub: 'Sales, tax and menu performance · sample data', C: Reports },
  { id: 'settings', label: 'Settings', icon: 'gear', sub: 'How this cafeteria runs', C: Settings },
  // Company HR / finance portal
  { id: 'company', label: 'Overview', icon: 'grid', sub: 'Your company at the cafeteria', C: CompanyHome },
  { id: 'employees', label: 'Employees & credit', icon: 'users', sub: 'Who gets meal credit, and how much', C: Employees },
  { id: 'approvals', label: 'Catering approvals', icon: 'calendar', sub: 'Meeting food requests above the approval limit', C: Approvals },
  { id: 'invoices', label: 'Invoices', icon: 'receipt', sub: 'Monthly GST invoices for meal credit and catering', C: Invoices }
];

export default function Layout({ admin, onLogout }) {
  const { section } = useParams();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const store = useAdmin();
  const [q, setQ] = useState(params.get('q') || '');
  const [bell, setBell] = useState(false);
  const [menu, setMenu] = useState(false); // phone and tablet: the sections slide in from the left
  const allowed = ADMIN_ROLE_SECTIONS[admin.role] || [];
  const cur = SECTIONS.find(s => s.id === section);
  if (!cur || !allowed.includes(cur.id)) return <Navigate to={'/' + allowed[0]} replace />;
  const C = cur.C;
  const isCompany = admin.role === 'company';
  const company = isCompany ? store.companies.find(c => c.id === admin.company) : null;

  // Live counts for the sidebar badges and the bell
  const lowStock = store.inventory.filter(i => i.qty / i.par < 0.25 && !i.po);
  const delayed = store.orders.filter(o => o.status === 'Delayed');
  const newOrders = store.orders.filter(o => ['New', 'Delayed'].includes(o.status));
  const pending = store.catering.filter(r => r.status === 'Pending' && (!isCompany || r.company === admin.company));
  const openComplaints = (store.complaints || []).filter(c => c.status === 'Open');
  const badges = { complaints: openComplaints.length, orders: newOrders.length, inventory: lowStock.length, corporate: pending.length, approvals: pending.length };
  const alerts = isCompany
    ? pending.map(r => ({ text: `Approve: ${r.title} · ₹${r.amt}`, to: '/approvals' }))
    : [...lowStock.map(i => ({ text: `${i.name} low: ${i.qty} ${i.unit} left`, to: '/inventory' })), ...delayed.map(o => ({ text: `Order ${o.no} is delayed`, to: '/orders?q=' + o.no })), ...openComplaints.map(c => ({ text: `Complaint ${c.id}: ${c.issue} on #${c.orderId}`, to: '/complaints' })), ...(admin.role === 'admin' ? pending.map(r => ({ text: `Catering waiting: ${r.title}`, to: '/corporate' })) : [])];

  function search(e) {
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    const t = term.toLowerCase();
    let target = cur.id;
    if (isCompany) target = 'employees';
    else if (/^(fh|c)-?\d+/i.test(term) || store.orders.some(o => o.cust.toLowerCase().includes(t))) target = 'orders';
    else if (store.menu.some(m => m.name.toLowerCase().includes(t))) target = 'menu';
    else if (store.staff.some(s => s.name.toLowerCase().includes(t))) target = allowed.includes('staff') ? 'staff' : cur.id;
    else if (store.inventory.some(i => i.name.toLowerCase().includes(t))) target = 'inventory';
    else if (allowed.includes('passes') && (store.passes || []).some(p => p.name.toLowerCase().includes(t) || p.phone.includes(term) || p.id.toLowerCase() === t)) target = 'passes';
    nav(`/${target}?q=${encodeURIComponent(term)}`);
  }

  return (
    <div className="shell">
      <div className="mtop">
        <button className="mtop-btn" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)}><Icon name="menu" size={22} /></button>
        <Logo size={22} dark />
        <span className="mtop-title">{cur.label}</span>
        {alerts.length > 0 && <button className="mtop-btn" aria-label={`Notifications, ${alerts.length} new`} onClick={() => setBell(b => !b)} style={{ position: 'relative' }}><Icon name="bell" size={20} /><span style={{ position: 'absolute', top: 8, right: 8, width: 8, height: 8, borderRadius: 4, background: 'var(--coral)' }} /></button>}
      </div>
      {menu && <div className="side-scrim" onClick={() => setMenu(false)} />}
      <nav className={'side' + (menu ? ' open' : '')} aria-label="Admin sections">
        <span style={{ padding: '0 10px 4px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Logo size={26} dark /><ByCompany height={28} dark /></span><button className="side-close" aria-label="Close menu" onClick={() => setMenu(false)}><Icon name="x" size={20} /></button></span>
        <span className="tiny" style={{ color: 'var(--on-dark-2)', padding: '0 10px 18px' }}>{isCompany ? `${company?.name} · company portal` : 'Admin · Sigmanix Cafeteria, Tower A'}</span>
        {SECTIONS.filter(s => allowed.includes(s.id)).map(s => (
          <NavLink key={s.id} to={'/' + s.id} onClick={() => setMenu(false)}><Icon name={s.icon} size={18} />{s.label}{badges[s.id] ? <span className="badge">{badges[s.id]}</span> : null}</NavLink>
        ))}
        <div style={{ marginTop: 'auto', padding: '14px 12px 0', borderTop: '1px solid rgba(244,241,232,.15)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 36, height: 36, borderRadius: 18, background: 'var(--saffron)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '700 15px var(--display)', flex: 'none' }}>{admin.name[0]}</span>
          <span style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}><b style={{ fontSize: 14 }}>{admin.name}</b><span className="tiny" style={{ color: 'var(--on-dark-2)' }}>{admin.title}</span></span>
          <button aria-label="Sign out" title="Sign out" onClick={onLogout} style={{ border: 0, background: 'none', color: 'var(--on-dark-2)' }}><Icon name="logout" size={18} /></button>
        </div>
      </nav>
      <main className="main">
        <header className="main-head" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><h1 className="h1 page-title" style={{ fontSize: 32 }}>{cur.label}</h1><span className="small muted">{cur.sub}</span></div>
          <div className="head-tools" style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center', position: 'relative' }}>
            <form className="head-search" onSubmit={search} style={{ display: 'flex', alignItems: 'center', gap: 8, height: 42, padding: '0 14px', borderRadius: 21, background: '#fff', border: '1px solid var(--line-2)', width: 260 }}>
              <Icon name="search" size={16} color="var(--muted)" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder={isCompany ? 'Search employees' : 'Search orders, dishes, people'} aria-label="Search" style={{ border: 0, outline: 0, background: 'none', flex: 1, minWidth: 0, fontSize: 14 }} />
              {q && <button type="button" aria-label="Clear search" onClick={() => { setQ(''); nav('/' + cur.id); }} style={{ border: 0, background: 'none', padding: 0, display: 'flex' }}><Icon name="x" size={14} color="var(--muted)" /></button>}
            </form>
            <button className="btn" aria-label={`Notifications, ${alerts.length} new`} aria-expanded={bell} onClick={() => setBell(b => !b)} style={{ width: 42, padding: 0, height: 42, position: 'relative' }}>
              <Icon name="bell" size={18} />
              {alerts.length > 0 && <span style={{ position: 'absolute', top: 6, right: 6, width: 9, height: 9, borderRadius: 5, background: 'var(--coral)' }} />}
            </button>
            {bell && (
              <div className="card rise bell-pop" style={{ position: 'absolute', right: 0, top: 50, width: 320, zIndex: 40, padding: 8, boxShadow: '0 16px 40px rgba(11,46,34,.15)' }} onMouseLeave={() => setBell(false)}>
                <div style={{ padding: '8px 10px', fontWeight: 700 }}>Needs attention</div>
                {!alerts.length && <div className="small muted" style={{ padding: '8px 10px 12px' }}>All clear. Nothing waiting on you.</div>}
                {alerts.map((a, i) => <Link key={i} to={a.to} onClick={() => setBell(false)} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px', borderRadius: 12, textDecoration: 'none', color: 'var(--ink)', fontSize: 14 }}><Icon name="alert" size={16} color="var(--saffron-line)" />{a.text}</Link>)}
              </div>
            )}
          </div>
        </header>
        <C key={cur.id + (params.get('q') || '')} />
      </main>
    </div>
  );
}
