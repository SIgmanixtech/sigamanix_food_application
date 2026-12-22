import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon, Switch, rupees, Modal, Field, CodeBoxes, Keypad, useToast } from '@foodhub/ui';
import { PLACES, CREDIT_WINDOWS, companyForEmail, passStatus, passLeft, passEnd, fmtDay } from '@foodhub/data';
import { api, DEMO } from '@foodhub/api';
import { useStore } from '../store.jsx';
import { BottomNav } from '../components.jsx';

function LinkEmail({ onClose }) {
  const { user, setUser } = useStore();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [step, setStep] = useState('email');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const company = companyForEmail(email);

  async function send() {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { setError('Enter your full work e-mail'); return; }
    setBusy(true); setError('');
    try { await api.sendWorkEmailCode(email.trim()); setStep('code'); } catch (e) { setError(e.message); }
    setBusy(false);
  }
  async function key(k) {
    if (k === 'del') { setCode(c => c.slice(0, -1)); return; }
    if (k === 'clr') { setCode(''); return; }
    const next = (code + k).slice(0, 4); setCode(next); setError('');
    if (next.length < 4) return;
    setBusy(true);
    try {
      const res = await api.verifyWorkEmail(email.trim(), next);
      setUser({ ...user, email: email.trim().toLowerCase(), companyId: res.companyId, company: res.company });
      toast(`${res.company} meal credit is on`); onClose();
    } catch (e) { setError(e.message); setCode(''); }
    setBusy(false);
  }

  return (
    <Modal title="Link your work e-mail" sub="Your company's meal credit starts right after." onClose={onClose}>
      {step === 'email' ? (
        <>
          <Field label="Work e-mail" error={error} hint={company ? `${company.name} · ${rupees(company.amount)} a day` : api.isMock ? 'Demo: any address at sigmanix.com or brightpath.in' : ''}>
            <input className={'input' + (error ? ' bad' : '')} type="email" autoFocus value={email} onChange={e => { setEmail(e.target.value); setError(''); }} onKeyDown={e => { if (e.key === 'Enter') send(); }} placeholder="you@company.com" />
          </Field>
          <button className="btn btn-primary btn-block" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send code'}</button>
        </>
      ) : (
        <>
          <span className="small muted" style={{ textAlign: 'center' }}>Code sent to {email}{api.isMock ? ` · demo code ${DEMO.emailOtp}` : ''}</span>
          <CodeBoxes value={code} error={!!error} />
          {error && <span className="fh-err" style={{ textAlign: 'center' }}>{error}</span>}
          <Keypad onKey={key} />
        </>
      )}
    </Modal>
  );
}

export default function Profile() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, setUser, logout, company, creditLeft, place, setPlace, lang, setLang, diet, setDiet, notify, setNotify, points, tickets, pass } = useStore();
  const [linking, setLinking] = useState(false);
  const [editName, setEditName] = useState(false);
  const [name, setName] = useState(user?.name || '');

  return (
    <div className="screen with-nav wide">
      <div className="page-hero" style={{ background: 'var(--green)', color: 'var(--on-dark)', padding: '24px 20px 28px', borderRadius: '0 0 32px 32px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <span style={{ width: 60, height: 60, borderRadius: 30, background: 'var(--saffron)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '800 24px var(--display)', flex: 'none' }}>{user ? user.name[0] : '?'}</span>
        <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          {editName ? (
            <span style={{ display: 'flex', gap: 6 }}>
              <input className="input" style={{ height: 38 }} value={name} maxLength={30} autoFocus onChange={e => setName(e.target.value)} aria-label="Your name" />
              <button className="btn btn-saffron" style={{ height: 38 }} onClick={() => { if (name.trim().length < 2) { toast('Name is too short', 'bad'); return; } setUser({ ...user, name: name.trim() }); setEditName(false); }}>Save</button>
            </span>
          ) : (
            <b style={{ font: '800 22px var(--display)', display: 'flex', alignItems: 'center', gap: 8 }}>{user ? user.name : 'Guest'}{user && <button aria-label="Edit name" onClick={() => setEditName(true)} style={{ border: 0, background: 'none', color: 'var(--on-dark-2)', padding: 0, display: 'flex' }}><Icon name="edit" size={16} /></button>}</b>
          )}
          <span className="small" style={{ color: 'var(--on-dark-2)' }}>{user ? `${company ? company.name + ' · ' : ''}${user.phone.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2')}` : 'Log in to save places and use meal credit'}</span>
        </span>
        {user ? <span style={{ height: 32, padding: '0 12px', borderRadius: 16, background: 'rgba(244,241,232,.12)', color: 'var(--saffron)', display: 'flex', alignItems: 'center', font: '700 13px var(--display)', flex: 'none' }}>{points} pts</span>
          : <Link to="/login" className="btn btn-saffron" style={{ height: 40 }}>Log in</Link>}
      </div>
      <div className="masonry" style={{ padding: '16px 16px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {user && company && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Icon name="building" color="var(--green)" />
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}><b>Meal credit left today</b><span className="tiny muted">{rupees(company.amount)} a day · resets at midnight · {CREDIT_WINDOWS.join(' and ').toLowerCase()}</span></span>
              <b style={{ font: '800 20px var(--display)' }}>{rupees(creditLeft())}</b>
            </div>
            <div className="bar" style={{ height: 8, borderRadius: 4, background: 'var(--cream-2)', overflow: 'hidden' }}><div style={{ height: 8, width: `${creditLeft() / company.amount * 100}%`, background: 'var(--mint)', transition: 'width .5s' }} /></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="tiny muted">Linked to {user.email}</span>
              <button className="btn" style={{ height: 30, fontSize: 12, border: 0, color: 'var(--nonveg)' }} onClick={() => { if (window.confirm(`Unlink ${user.email}? You will stop getting ${company.name} meal credit.`)) setUser({ ...user, email: '', companyId: null, company: null }); }}>Unlink</button>
            </div>
          </div>
        )}
        {user && !company && (
          <button className="card lift" onClick={() => setLinking(true)} style={{ display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', border: '1.5px dashed var(--green)' }}>
            <Icon name="building" color="var(--green)" />
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}><b>Link your work e-mail</b><span className="tiny muted">Get your company's daily meal credit and book meeting food</span></span>
            <Icon name="arrowRight" size={16} color="var(--green)" />
          </button>
        )}
        {user && (
          <Link to="/plans" className="card lift" style={{ display: 'flex', alignItems: 'center', gap: 14, textDecoration: 'none', color: 'var(--ink)', ...(pass ? {} : { border: '1.5px dashed var(--green)' }) }}>
            <Icon name="ticket" color="var(--green)" />
            {pass ? (
              <>
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}><b>{pass.planName}</b><span className="tiny muted">{passStatus(pass) === 'Starts soon' ? `Starts on ${fmtDay(pass.start)}` : `${passStatus(pass)} · until ${fmtDay(passEnd(pass))}`}</span></span>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}><b style={{ font: '800 20px var(--display)' }}>{passLeft(pass)}</b><span className="tiny muted">meals left</span></span>
              </>
            ) : (
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}><b>Get a meal pass</b><span className="tiny muted">Prepaid monthly lunches, cheaper than paying each day</span></span>
            )}
            <Icon name="arrowRight" size={16} color="var(--green)" />
          </Link>
        )}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <b style={{ fontSize: 15 }}>Deliver to</b>
          {PLACES.map(p => (
            <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', padding: '4px 0' }}>
              <input type="radio" name="place" checked={place.id === p.id} onChange={() => { setPlace(p); toast(`Delivering to ${p.label}`); }} style={{ width: 20, height: 20, accentColor: 'var(--green)', margin: 0 }} />
              <span style={{ display: 'flex', flexDirection: 'column' }}><span style={{ fontWeight: 600, fontSize: 14 }}>{p.label}</span><span className="tiny muted">{p.where}</span></span>
            </label>
          ))}
          <span className="tiny muted">Tip: scan the QR sticker on any desk or table to switch place instantly.</span>
        </div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <b style={{ fontSize: 15 }}>Menu language</b>
          <div className="seg">{['English', 'తెలుగు', 'हिंदी'].map(l => <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{l}</button>)}</div>
          <span className="tiny muted">Dish names change to the language you pick.</span>
        </div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <b style={{ fontSize: 15 }}>Food preferences</b>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{Object.keys(diet).map(k => <button key={k} className={'chip' + (diet[k] ? ' on' : '')} aria-pressed={diet[k]} onClick={() => setDiet(d => ({ ...d, [k]: !d[k] }))}>{k}</button>)}</div>
          <span className="tiny muted">The menu only shows dishes that match.</span>
        </div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <b style={{ fontSize: 15 }}>Notifications</b>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}><span style={{ display: 'flex', flexDirection: 'column' }}><span style={{ fontSize: 14, fontWeight: 600 }}>Order updates on WhatsApp</span><span className="tiny muted">Ready, out for delivery, receipts</span></span><Switch label="WhatsApp updates" on={notify.whatsapp} onChange={v => setNotify(n => ({ ...n, whatsapp: v }))} /></div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}><span style={{ display: 'flex', flexDirection: 'column' }}><span style={{ fontSize: 14, fontWeight: 600 }}>Offers and today's special</span><span className="tiny muted">At most one message a day</span></span><Switch label="Offers" on={notify.offers} onChange={v => setNotify(n => ({ ...n, offers: v }))} /></div>
        </div>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {[['users', 'Group order', '/group'], ['calendar', 'Meeting food', '/meeting'], ['receipt', 'Order history', '/orders'], ['help', `Help and complaints${tickets.some(t => t.status === 'Open') ? ' · ' + tickets.filter(t => t.status === 'Open').length + ' open' : ''}`, '/help']].map(([icon, label, to], i, a) => (
            <Link key={to} to={to} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', textDecoration: 'none', color: 'var(--ink)', borderBottom: i < a.length - 1 ? '1px solid var(--cream-2)' : 0 }}><Icon name={icon} color="var(--green)" /><span style={{ flex: 1, fontWeight: 600 }}>{label}</span><Icon name="arrowRight" size={16} color="var(--muted)" /></Link>
          ))}
        </div>
        {user && <button className="btn btn-danger" onClick={() => { logout(); nav('/login'); }}><Icon name="logout" size={18} />Log out</button>}
      </div>
      {linking && <LinkEmail onClose={() => setLinking(false)} />}
      <BottomNav />
    </div>
  );
}
