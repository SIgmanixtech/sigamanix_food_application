import React, { useState } from 'react';
import { useParams, useNavigate, Link, Navigate } from 'react-router-dom';
import { Icon, Stepper, rupees, useToast } from '@foodhub/ui';
import { byId, OPTIONS, remaining, isAvailable, dishName, SPECIAL_ID } from '@foodhub/data';
import { useStore } from '../store.jsx';

const HERO = ['#CFE5D7', '#F6DDB0', '#F4C08A', '#EE9A78'];
const CHILLI = ['M40 70c10-14 26-14 30-4-10 0-20 4-30 4z', 'M178 60c10-14 26-14 30-4-10 0-20 4-30 4z', 'M186 200c10-14 26-14 30-4-10 0-20 4-30 4z'];

export default function Dish() {
  const { id } = useParams();
  const dish = byId(id);
  const nav = useNavigate();
  const { addLine, roomFor, lang } = useStore();
  const toast = useToast();
  const [spice, setSpice] = useState(1);
  const [size, setSize] = useState('regular');
  const [addons, setAddons] = useState({ chutney: true });
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [added, setAdded] = useState(false);
  if (!dish) return <Navigate to="/home" replace />;

  const unit = dish.price + OPTIONS.sizes.find(s => s.id === size).extra + OPTIONS.addons.reduce((s, a) => s + (addons[a.id] ? a.price : 0), 0);
  const change = fn => (...a) => { setAdded(false); fn(...a); };

  const room = roomFor(dish.id);
  const closed = dish.id === SPECIAL_ID && new Date().getHours() >= 11;
  const orderable = isAvailable(dish) && room > 0 && !closed;

  function add() {
    const n = addLine(dish.id, Math.min(qty, room), { spice: OPTIONS.spice[spice], size, addons: Object.keys(addons).filter(k => addons[k]) }, unit, note.trim().slice(0, 120));
    if (!n) { toast('No more of this dish left today', 'bad'); return; }
    if (n < qty) toast(`Only ${n} added. That is all that is left today.`, 'info');
    setAdded(true); setQty(1);
  }

  return (
    <div className="screen wide dish-layout">
      <div className="dish-hero" style={{ height: 290, flex: 'none', background: HERO[spice], position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background .4s' }}>
        <button className="iconbtn" aria-label="Back" onClick={() => nav(-1)} style={{ position: 'absolute', left: 16, top: 18 }}><Icon name="back" /></button>
        <svg width="230" height="230" viewBox="0 0 230 230" role="img" aria-label={dish.name + ' on a plate'}>
          <g className="dish-spin">
            <circle cx="115" cy="125" r="92" fill="#FFFDF7" />
            <circle cx="115" cy="125" r="80" fill="none" stroke="#EDE7D6" strokeWidth="2" />
            <circle cx="115" cy="125" r="56" fill={dish.c1} />
            <circle cx="98" cy="112" r="16" fill={dish.c2} />
            <circle cx="134" cy="140" r="11" fill={dish.c2} />
            <circle cx="80" cy="182" r="12" fill="#F4F1E8" stroke="#D9D2BD" />
            <circle cx="150" cy="182" r="12" fill="#3E8E5E" />
          </g>
          {CHILLI.slice(0, spice).map(d => <path key={d} className="pop" d={d} fill="#B3261E" />)}
        </svg>
      </div>
      <div className="dish-body" style={{ flex: 1, marginTop: -24, background: 'var(--cream)', borderRadius: '28px 28px 0 0', padding: '22px 20px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h1 className="h1" style={{ fontSize: 26 }}>{dishName(dish, lang)}</h1><span style={{ font: '700 20px var(--display)' }}>{rupees(dish.price)}</span></div>
          <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>{dish.tag}. Ready in about {dish.time} min.</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className={'tag ' + (dish.veg ? 'good' : 'bad')}>{dish.veg ? 'Vegetarian' : 'Non-vegetarian'}</span>
            <span className="tag plain">Contains: dairy (ghee add-on)</span>
            {isAvailable(dish) && remaining(dish) <= 10 && <span className="tag bad">Only {remaining(dish)} left today</span>}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><b style={{ fontSize: 15 }}>Spice level</b><span className="small muted">{OPTIONS.spice[spice]}</span></div>
          <div style={{ display: 'flex', gap: 8 }}>
            {['None', '1 chilli', '2 chillies', '3 chillies'].map((t, i) => (
              <button key={t} aria-label={OPTIONS.spice[i]} aria-pressed={i === spice} onClick={change(() => setSpice(i))}
                style={{ flex: 1, height: 48, borderRadius: 14, border: `1.5px solid ${i === spice ? 'var(--green)' : 'var(--line-2)'}`, background: i === spice ? 'var(--green)' : '#fff', color: i === spice ? '#fff' : 'var(--ink)', fontSize: 13, fontWeight: 500 }}>{t}</button>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <b style={{ fontSize: 15 }}>Size</b>
          <div className="seg">{OPTIONS.sizes.map(s => <button key={s.id} className={s.id === size ? 'on' : ''} onClick={change(() => setSize(s.id))}>{s.label}{s.extra ? ` (+${rupees(s.extra)})` : ''}</button>)}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <b style={{ fontSize: 15 }}>Add-ons</b>
          {OPTIONS.addons.map(a => (
            <label key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, height: 48, padding: '0 14px', background: '#fff', border: `1px solid ${addons[a.id] ? 'var(--green)' : 'var(--line)'}`, borderRadius: 14, cursor: 'pointer' }}>
              <input type="checkbox" checked={!!addons[a.id]} onChange={change(() => setAddons(x => ({ ...x, [a.id]: !x[a.id] })))} style={{ width: 20, height: 20, accentColor: 'var(--green)', margin: 0 }} />
              <span style={{ flex: 1, fontSize: 14 }}>{a.label}</span><span className="muted" style={{ fontSize: 14 }}>+{rupees(a.price)}</span>
            </label>
          ))}
        </div>
        <label className="label" style={{ fontSize: 15 }}>Note for the kitchen<input className="input" value={note} maxLength={120} onChange={change(e => setNote(e.target.value))} placeholder="e.g. less oil, extra crispy" /><span className="tiny muted" style={{ fontWeight: 400 }}>For allergies, also tell the counter. The kitchen sees this note on your ticket.</span></label>
      </div>
      <div className="footer-bar">
        {!orderable && !added ? (
          <div className="btn" style={{ flex: 1, height: 56, borderRadius: 28, background: 'var(--cream-3)', borderColor: 'var(--cream-3)', color: 'var(--muted)' }}>
            {closed ? 'Pre-orders closed at 11:00 AM' : !isAvailable(dish) ? 'Sold out for today' : 'All that is left is in your cart'}
          </div>
        ) : <><Stepper value={qty} min={1} onChange={change(v => setQty(Math.min(v, room)))} />
        {added
          ? <Link to="/cart" className="btn btn-saffron pop" style={{ flex: 1, height: 56, borderRadius: 28, fontSize: 16 }}><Icon name="check" size={18} />Added · Go to cart</Link>
          : <button className="btn btn-primary" style={{ flex: 1, height: 56, borderRadius: 28, fontSize: 16 }} onClick={add}>Add to cart · {rupees(unit * qty)}</button>}</>}
      </div>
    </div>
  );
}
