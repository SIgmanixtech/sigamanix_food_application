import React from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { Icon, Logo, CompanyLogo, rupees } from '@foodhub/ui';
import { byId, OPTIONS, dishName } from '@foodhub/data';
import { useStore } from './store.jsx';

export function BottomNav() {
  const items = [['/home', 'home', 'Home'], ['/orders', 'receipt', 'Orders'], ['/rewards', 'gift', 'Rewards'], ['/profile', 'user', 'Profile']];
  return (
    <nav className="bottomnav" aria-label="Main">
      {items.map(([to, icon, label]) => (
        <NavLink key={to} to={to}><Icon name={icon} size={22} />{label}<span className="dot" /></NavLink>
      ))}
    </nav>
  );
}

export function TopBar({ title, back = -1, right }) {
  const nav = useNavigate();
  return (
    <div className="topbar">
      <button className="iconbtn" aria-label="Back" onClick={() => (typeof back === 'string' ? nav(back) : nav(back))}><Icon name="back" /></button>
      <h1 className="h1" style={{ fontSize: 24 }}>{title}</h1>
      {right && <div style={{ marginLeft: 'auto' }}>{right}</div>}
    </div>
  );
}

export function CartBar() {
  const { count, subtotal } = useStore();
  if (!count) return null;
  return (
    <Link to="/cart" className="cartbar pop">
      <span style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 12, color: 'var(--on-dark-2)' }}>{count} {count === 1 ? 'item' : 'items'}</span>
        <span style={{ font: '700 17px var(--display)' }}>{rupees(subtotal)}</span>
      </span>
      <span className="go">View cart <Icon name="arrowRight" size={16} /></span>
    </Link>
  );
}

// Shown instead of a screen that needs a signed-in (or company) account.
export function LoginGate({ title, need = 'login', text }) {
  const { user } = useStore();
  const companyNeeded = need === 'company' && user;
  return (
    <div className="screen">
      <TopBar title={title} />
      <div className="pad" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, textAlign: 'center' }}>
        <span className="pop" style={{ width: 88, height: 88, borderRadius: 44, background: 'var(--saffron-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={companyNeeded ? 'building' : 'lock'} size={38} color="var(--green)" stroke={1.7} /></span>
        <h2 className="h1" style={{ fontSize: 24 }}>{companyNeeded ? 'Link your work e-mail first' : 'Log in to continue'}</h2>
        <p className="muted" style={{ margin: 0, lineHeight: 1.5, maxWidth: 320 }}>{text}</p>
        <Link to={companyNeeded ? '/profile' : '/login'} className="btn btn-primary" style={{ height: 50, padding: '0 28px', borderRadius: 25 }}>{companyNeeded ? 'Link work e-mail' : 'Log in with mobile'}</Link>
      </div>
    </div>
  );
}

// Thin row with label and value, used in bills.
export function Line({ label, value, strong, tone }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: strong ? 17 : 14, font: strong ? '700 17px var(--display)' : undefined, color: tone || (strong ? 'var(--ink)' : 'var(--muted)') }}>
      <span>{label}</span><span>{value}</span>
    </div>
  );
}

// ---------- Laptop and desktop (shown from 1024px wide; phones keep the app layout) ----------

const SITE_LINKS = [['/home', 'Menu'], ['/orders', 'Orders'], ['/group', 'Group order'], ['/meeting', 'Meeting food'], ['/rewards', 'Rewards']];
const NO_CHROME = ['/', '/login'];

export function SiteHeader() {
  const { pathname } = useLocation();
  const { count, subtotal, user, place, orders } = useStore();
  if (NO_CHROME.includes(pathname)) return null;
  const active = orders.filter(o => o.status === 'active').length;
  return (
    <header className="site-header">
      <div className="site-header-in">
        <Link to="/home" aria-label="FoodHub home, by Sigmanix" style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0, textDecoration: 'none' }}><Logo size={24} /><span aria-hidden="true" style={{ width: 1, height: 28, background: 'var(--line)' }} /><CompanyLogo height={30} /></Link>
        <nav className="site-nav" aria-label="Main">
          {SITE_LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive || (to === '/home' && pathname.startsWith('/dish')) ? 'on' : '')}>
              {label}{to === '/orders' && active > 0 && <span className="site-badge">{active}</span>}
            </NavLink>
          ))}
        </nav>
        <Link to="/profile" className="site-place" title="Change where you are">
          <Icon name="pin" size={16} color="var(--green)" /><span>{place.label} · {place.where}</span><Icon name="chevronDown" size={14} color="var(--muted)" />
        </Link>
        <Link to="/cart" className={'site-cart' + (count ? ' full' : '')} aria-label={`Cart, ${count} items`}>
          <Icon name="bag" size={18} />{count ? <><b>{count}</b><span>{rupees(subtotal)}</span></> : <span>Cart</span>}
        </Link>
        {user
          ? <NavLink to="/profile" className="site-avatar" aria-label="Profile">{user.name[0]}</NavLink>
          : <Link to="/login" className="btn btn-primary" style={{ height: 40, padding: '0 18px' }}>Log in</Link>}
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { pathname } = useLocation();
  if (NO_CHROME.includes(pathname)) return null;
  return (
    <footer className="site-footer">
      <div className="site-footer-in">
        <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Logo size={20} /><span className="tiny muted" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><CompanyLogo height={26} /> Cafeteria · Tower A, Hyderabad</span></span>
        <nav style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
          <Link to="/home">Menu</Link><Link to="/orders">Orders</Link><Link to="/rewards">Lunch Club</Link><Link to="/help">Help and complaints</Link><Link to="/profile">Account</Link>
        </nav>
        <span className="tiny muted">Open 8 AM – 9 PM, Monday to Saturday</span>
      </div>
    </footer>
  );
}

// The cart beside the menu on wide screens.
export function CartPanel() {
  const { lines, changeLine, subtotal, count, lang, user, company } = useStore();
  return (
    <aside className="cart-panel card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 className="h2">Your order</h2>{count > 0 && <span className="tiny muted">{count} {count === 1 ? 'item' : 'items'}</span>}
      </div>
      {!lines.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '26px 8px', textAlign: 'center' }}>
          <span style={{ width: 64, height: 64, borderRadius: 32, background: 'var(--cream-2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="bag" size={28} color="var(--muted)" stroke={1.6} /></span>
          <b>Your cart is empty</b>
          <span className="small muted">Add dishes from the menu. They show up here.</span>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '44vh', overflowY: 'auto', margin: '0 -4px', padding: '0 4px' }}>
            {lines.map(l => {
              const d = byId(l.id);
              const opt = l.opts ? [l.opts.spice, l.opts.size === 'large' ? 'Large' : null, ...(l.opts.addons || []).map(a => OPTIONS.addons.find(x => x.id === a)?.label || a)].filter(Boolean).join(' · ') : '';
              return (
                <div key={l.key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{dishName(d, lang)}</span>
                    {opt && <span className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{opt}</span>}
                  </span>
                  <span className="stepper" style={{ height: 32 }}><button aria-label="Remove one" onClick={() => changeLine(l.key, -1)} style={{ height: 28 }}>−</button><span>{l.qty}</span><button aria-label="Add one" onClick={() => changeLine(l.key, 1)} style={{ height: 28 }}>+</button></span>
                  <span style={{ width: 54, textAlign: 'right', fontWeight: 600, fontSize: 14 }}>{rupees(l.qty * l.unit)}</span>
                </div>
              );
            })}
          </div>
          <div style={{ height: 1, background: 'var(--line)' }} />
          <Line label="Subtotal" value={rupees(subtotal)} strong />
          <span className="tiny muted">{company ? `${company.name} meal credit is applied at checkout.` : user ? 'Taxes and delivery are added at checkout.' : 'Log in at checkout to use meal credit and earn points.'}</span>
          <Link to="/cart" className="btn btn-primary btn-block" style={{ height: 50 }}>Checkout <Icon name="arrowRight" size={16} /></Link>
        </>
      )}
    </aside>
  );
}
