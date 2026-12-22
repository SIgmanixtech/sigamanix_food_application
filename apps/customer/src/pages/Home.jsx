import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, Logo, VegMark, Plate, rupees, useToast } from '@foodhub/ui';
import { LIVE, CATEGORIES, SPECIAL_ID, byId, remaining, isAvailable, currentWindow, nextWindow, floorRunSlots, fmtMins, dishName, passStatus, passLeft, passCover, todayKey } from '@foodhub/data';
import { useStore, useVisibleMenu } from '../store.jsx';
import { BottomNav, CartBar, CartPanel } from '../components.jsx';

export default function Home() {
  const { place, user, qtyOf, roomFor, changeQty, lang, diet, orders, pass } = useStore();
  const toast = useToast();
  const menu = useVisibleMenu();
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const special = byId(SPECIAL_ID);
  const needle = q.trim().toLowerCase();
  const shown = menu.filter(m => (cat === 'All' || m.cat === cat) && m.id !== SPECIAL_ID && (m.name.toLowerCase().includes(needle) || dishName(m, lang).toLowerCase().includes(needle)))
    .sort((a, b) => (isAvailable(b) ? 1 : 0) - (isAvailable(a) ? 1 : 0));
  const now = new Date();
  const hour = now.getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const win = currentWindow(now);
  const nextWin = nextWindow(now);
  const slot = floorRunSlots(now, 1)[0];
  const activeOrder = orders.find(o => o.status === 'active');
  const preorderOpen = hour < 11;
  const specialOk = isAvailable(special) && preorderOpen && LIVE.toggles.preorder !== false;
  const dietOn = Object.keys(diet).filter(k => diet[k]);

  function plus(m) {
    if (roomFor(m.id) <= 0) { toast(`Only ${remaining(m)} ${m.name} left today`, 'bad'); return; }
    changeQty(m.id, 1);
  }

  return (
    <div className="screen with-nav wide">
      <div className="home-layout">
      <div className="home-main">
      <div className="home-top" style={{ padding: '22px 20px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="mobile-only" style={{ display: 'flex', alignItems: 'center' }}><Logo size={26} by /></div>
        <div className="mobile-only" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Link to="/profile" className="btn" style={{ height: 40, padding: '0 14px 0 10px', fontWeight: 500, fontSize: 13, minWidth: 0 }}>
            <Icon name="pin" size={18} color="var(--green)" /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{place.label} · {place.where}</span><Icon name="chevronDown" size={14} color="var(--muted)" />
          </Link>
          <Link to="/profile" aria-label="Profile" style={{ width: 44, height: 44, borderRadius: 22, background: 'var(--green)', color: 'var(--saffron)', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', font: '700 15px var(--display)', flex: 'none' }}>{user ? user.name[0] : <Icon name="user" size={20} />}</Link>
        </div>
        <div className="home-hero">
        <h1 className="h1 home-greet" style={{ fontSize: 30 }}>{greet}{user ? `, ${user.name}` : ''}.<br /><span style={{ color: 'var(--muted)', fontWeight: 500 }}>What are we eating?</span></h1>


        <div className="home-stats" style={{ display: 'flex', gap: 10 }}>
          <div className="card" style={{ flex: 1, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="tiny muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span className={win ? 'pulse' : ''} style={{ width: 8, height: 8, borderRadius: 4, background: win ? '#C2410C' : 'var(--muted)' }} />Cafeteria now</span>
            {win ? (
              <>
                <span style={{ font: '700 16px var(--display)' }}>{win.id} · ~12 min</span>
                <span style={{ display: 'flex', gap: 3 }} aria-label="Crowd level 4 of 5">{[1, 2, 3, 4, 5].map(i => <span key={i} style={{ flex: 1, height: 5, borderRadius: 3, background: i <= 4 ? '#C2410C' : 'var(--line)' }} />)}</span>
              </>
            ) : (
              <>
                <span style={{ font: '700 16px var(--display)' }}>Closed now</span>
                <span className="tiny muted">{nextWin.id} from {fmtMins(nextWin.from)}</span>
              </>
            )}
          </div>
          <div style={{ flex: 1, background: 'var(--green)', color: 'var(--on-dark)', borderRadius: 16, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="tiny" style={{ color: 'var(--on-dark-2)' }}>{slot?.tomorrow ? 'First floor run tomorrow' : 'Next floor run'}</span>
            <span style={{ font: '700 16px var(--display)' }}>{slot ? fmtMins(slot.at) : '—'}</span>
            <span className="tiny" style={{ color: 'var(--saffron)' }}>{win ? 'Skip the queue, eat at desk' : 'Pre-order now'}</span>
          </div>
        </div>
        </div>
        {activeOrder && (
          <Link to={'/track/' + activeOrder.id} className="rise" style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'var(--saffron)', color: 'var(--ink)', borderRadius: 16, padding: '10px 14px', textDecoration: 'none' }}>
            <span className="pulse" style={{ width: 10, height: 10, borderRadius: 5, background: 'var(--green)' }} />
            <b style={{ flex: 1, fontSize: 14 }}>#{activeOrder.id} is on its way through the kitchen</b>
            <span style={{ fontWeight: 600, fontSize: 13 }}>Track →</span>
          </Link>
        )}
        {pass && ['Active', 'Paused today'].includes(passStatus(pass)) && (
          <Link to="/plans" style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#fff', border: '1px solid var(--line)', color: 'var(--ink)', borderRadius: 16, padding: '10px 14px', textDecoration: 'none', fontSize: 13 }}>
            <Icon name="ticket" size={18} color="var(--green)" />
            <span style={{ flex: 1 }}><b>{pass.planName}</b> · {Object.keys(pass.slots).map(w => `${passLeft(pass, w)} ${w.toLowerCase()}`).join(', ')} left
              {win && pass.slots[win.id] ? ` · ${passCover(pass, { day: todayKey(), window: win.id, amount: 1 }).why || `${win.id} now is on the pass`}` : ''}</span>
            <Icon name="arrowRight" size={14} color="var(--muted)" />
          </Link>
        )}
        <label className="home-search" style={{ display: 'flex', alignItems: 'center', gap: 8, height: 44, padding: '0 14px', borderRadius: 22, background: '#fff', border: '1px solid var(--line)' }}>
          <Icon name="search" size={18} color="var(--muted)" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search dosa, biryani, chai…" aria-label="Search the menu" style={{ border: 0, outline: 0, background: 'none', flex: 1, minWidth: 0, fontSize: 14 }} />
          {q && <button aria-label="Clear search" onClick={() => setQ('')} style={{ border: 0, background: 'none', padding: 0, display: 'flex' }}><Icon name="x" size={16} color="var(--muted)" /></button>}
        </label>
        <div className="noscroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', margin: '0 -20px', padding: '0 20px' }}>
          {CATEGORIES.map(c => <button key={c} className={'chip' + (c === cat ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>)}
        </div>
      </div>
      <div className="home-list" style={{ padding: '14px 20px 130px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="home-quick" style={{ display: 'flex', gap: 10 }}>
          <Link to="/group" className="card lift" style={{ flex: 1, textDecoration: 'none', color: 'var(--ink)', display: 'flex', gap: 10, alignItems: 'center', padding: 12 }}><Icon name="users" color="var(--green)" /><span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>Group order</b><span className="tiny muted">Order with your team</span></span></Link>
          <Link to="/meeting" className="card lift" style={{ flex: 1, textDecoration: 'none', color: 'var(--ink)', display: 'flex', gap: 10, alignItems: 'center', padding: 12 }}><Icon name="calendar" color="var(--green)" /><span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>Meeting food</b><span className="tiny muted">Tea, snacks, lunch</span></span></Link>
        </div>
        {dietOn.length > 0 && (
          <Link to="/profile" className="notice good" style={{ textDecoration: 'none' }}><Icon name="leaf" size={16} /><span style={{ flex: 1 }}>Showing {dietOn.join(' · ')} dishes only</span><b>Change</b></Link>
        )}
        {(cat === 'All' || cat === special.cat) && !q && menu.includes(special) && (
          <Link to={specialOk ? '/dish/' + special.id : '/rewards'} className="lift" style={{ textDecoration: 'none', color: 'var(--ink)', background: specialOk ? 'var(--saffron)' : 'var(--cream-2)', borderRadius: 22, padding: 18, display: 'flex', gap: 14, alignItems: 'center', position: 'relative', overflow: 'hidden' }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
              <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: .6, textTransform: 'uppercase', color: '#5C3A00' }}>Today's special</span>
              <span style={{ font: '800 20px/1.15 var(--display)' }}>Hyderabadi {dishName(special, lang)}</span>
              <span className="small" style={{ color: '#4A3300' }}>
                {specialOk ? `Pre-order closes at 11:00 AM · ${rupees(special.price)} · ${remaining(special)} left` : !isAvailable(special) ? 'Sold out for today · vote for Friday’s special →' : 'Pre-orders closed at 11:00 AM · back tomorrow'}
              </span>
            </span>
            <span style={{ filter: specialOk ? 'none' : 'grayscale(.7)', opacity: specialOk ? 1 : .7 }}><Plate c1="#E8A13A" c2="#C2410C" size={88} /></span>
          </Link>
        )}
        <div className="dish-grid">
        {shown.map(m => {
          const qty = qtyOf(m.id), left = remaining(m), ok = isAvailable(m);
          return (
            <div key={m.id} className="card dish-card" style={{ padding: 12, display: 'flex', gap: 12, alignItems: 'center', opacity: ok ? 1 : .55 }}>
              <span style={{ filter: ok ? 'none' : 'grayscale(1)' }}><Plate c1={m.c1} c2={m.c2} /></span>
              <Link to={'/dish/' + m.id} style={{ flex: 1, minWidth: 0, textDecoration: 'none', color: 'var(--ink)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><VegMark veg={m.veg} /><span style={{ font: '700 15px var(--display)' }}>{dishName(m, lang)}</span></span>
                <span className="tiny muted">{m.time} min · {m.tag}</span>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span style={{ fontWeight: 600, fontSize: 14 }}>{rupees(m.price)}</span>{ok && left <= 10 && <span className="tag bad" style={{ padding: '2px 8px', fontSize: 11 }}>Only {left} left</span>}</span>
              </Link>
              {!ok
                ? <span className="tag plain">Sold out</span>
                : qty === 0
                  ? <button className="btn" style={{ height: 38, borderColor: 'var(--green)', color: 'var(--green)' }} onClick={() => plus(m)}>Add</button>
                  : <span className="stepper dark"><button aria-label="Remove one" onClick={() => changeQty(m.id, -1)}>−</button><span>{qty}</span><button aria-label="Add one" onClick={() => plus(m)}>+</button></span>}
            </div>
          );
        })}
        </div>
        {shown.length === 0 && <p className="muted" style={{ textAlign: 'center' }}>{q ? `No dishes match “${q}”.` : 'No dishes here with your food preferences.'}</p>}
      </div>
      </div>
      <CartPanel />
      </div>
      <CartBar />
      <BottomNav />
    </div>
  );
}
