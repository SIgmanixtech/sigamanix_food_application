import React, { useEffect, useState } from 'react';
import { Icon, Keypad, CodeBoxes, Field } from '@foodhub/ui';
import { STAFF, ADMIN_USERS, ROLE_SCREENS } from '@foodhub/data';
import { api, DEMO, resetDemo } from '@foodhub/api';

// Staff and admin sign-in live on the one FoodHub sign-in page. On success the session is saved in this
// browser (the same keys the staff app and admin portal read) and the person is sent to their screens.
const STAFF_SESSION = 'foodhub.staff.session';
const STAFF_DEVICE = 'foodhub.staff.device';
const ADMIN_SESSION = 'foodhub.admin.session';
const MAX_TRIES = 5, LOCK_SECS = 30;

const go = path => window.location.assign(path);
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };

const SCREENS = [
  { id: 'kitchen', label: 'Kitchen', sub: 'Tickets by station', icon: 'chef' },
  { id: 'pos', label: 'Counter billing', sub: 'POS and cash', icon: 'cash' },
  { id: 'runner', label: 'Runner', sub: 'Floor runs', icon: 'run' },
  { id: 'display', label: 'Pickup screen', sub: 'TV, no PIN', icon: 'monitor' }
];

export function StaffSignIn({ screen: initial }) {
  const [screen, setScreen] = useState(() => SCREENS.find(s => s.id === initial) || null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState(0);
  const [lockedFor, setLockedFor] = useState(0);

  useEffect(() => {
    if (lockedFor <= 0) return undefined;
    const t = setTimeout(() => setLockedFor(s => { if (s <= 1) { setTries(0); setError(''); } return s - 1; }), 1000);
    return () => clearTimeout(t);
  }, [lockedFor]);

  function choose(s) {
    if (s.id === 'display') { save(STAFF_DEVICE, 'display'); go('/staff/display'); return; }
    setScreen(s); setPin(''); setError('');
  }

  async function key(k) {
    if (!screen || busy || lockedFor) return;
    if (k === 'del') { setPin(p => p.slice(0, -1)); setError(''); return; }
    if (k === 'clr') { setPin(''); setError(''); return; }
    const next = (pin + k).slice(0, 4);
    setPin(next);
    if (next.length < 4) return;
    setBusy(true);
    try {
      const { staff } = await api.staffSignIn(next, screen.id);
      save(STAFF_SESSION, { screen: screen.id, staff, since: Date.now() });
      save(STAFF_DEVICE, screen.id);
      go('/staff/' + screen.id);
      return;
    } catch (e) {
      const t = e.code === 'wrong_role' ? tries : tries + 1;
      setTries(t); setPin('');
      if (t >= MAX_TRIES) { setLockedFor(LOCK_SECS); setError(`Too many wrong PINs. Locked for ${LOCK_SECS} seconds.`); }
      else setError(e.message);
    }
    setBusy(false);
  }

  return (
    <>
      <span className="label" style={{ marginBottom: -6 }}>Which screen?</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {SCREENS.map(s => (
          <button key={s.id} type="button" onClick={() => choose(s)} aria-pressed={screen?.id === s.id} data-screen={s.id}
            style={{ textAlign: 'left', borderRadius: 14, border: `2px solid ${screen?.id === s.id ? 'var(--green)' : 'var(--line)'}`, background: screen?.id === s.id ? 'var(--saffron-soft)' : '#fff', padding: '10px 12px', display: 'flex', gap: 10, alignItems: 'center', color: 'var(--ink)' }}>
            <Icon name={s.icon} size={22} color="var(--green)" />
            <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.25, minWidth: 0 }}><b style={{ fontSize: 14 }}>{s.label}</b><span className="tiny muted">{s.sub}</span></span>
          </button>
        ))}
      </div>
      <div style={{ opacity: screen ? 1 : .45, transition: 'opacity .2s', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className={error ? 'shake' : ''}><CodeBoxes value={pin} error={!!error} /></div>
        <span style={{ textAlign: 'center', fontSize: 13, color: error ? 'var(--nonveg)' : 'var(--muted)', minHeight: 18, lineHeight: 1.4 }}>
          {lockedFor ? `Locked. Try again in ${lockedFor}s.` : error || (busy ? 'Checking…' : screen ? `${screen.label}: enter your 4-digit PIN` : 'Pick a screen first')}
        </span>
        <div style={{ pointerEvents: screen && !lockedFor ? 'auto' : 'none', opacity: lockedFor ? .4 : 1 }}><Keypad onKey={key} /></div>
      </div>
      {api.isMock && (
        <details className="tiny muted" style={{ lineHeight: 1.6 }}>
          <summary style={{ cursor: 'pointer' }}>Demo PINs and who can open what</summary>
          <table style={{ marginTop: 6, borderCollapse: 'collapse', width: '100%' }}>
            <tbody>{STAFF.map(s => <tr key={s.pin}><td style={{ padding: '2px 8px 2px 0', color: 'var(--ink)' }}><b>{s.pin}</b></td><td style={{ padding: '2px 8px' }}>{s.name} · {s.role}</td><td>{(ROLE_SCREENS[s.role] || []).filter(x => x !== 'display').join(', ')}</td></tr>)}</tbody>
          </table>
        </details>
      )}
    </>
  );
}

export function AdminSignIn() {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState('email');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState(0);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function send(e) {
    e?.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { setError('Enter a valid work e-mail'); return; }
    setBusy(true); setError('');
    try { await api.adminSendCode(email.trim()); setStep('code'); setCode(''); setTries(0); setResendIn(30); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }
  async function verify(e) {
    e.preventDefault();
    if (code.length !== 6) { setError('Enter all 6 digits'); return; }
    setBusy(true);
    try {
      const res = await api.adminVerify(email.trim(), code);
      save(ADMIN_SESSION, { user: res.user, at: Date.now() });
      go('/admin/');
      return;
    } catch (err) {
      const t = tries + 1; setTries(t); setCode('');
      setError(t >= MAX_TRIES ? 'Too many wrong codes. Ask for a new code.' : `${err.message} ${MAX_TRIES - t} tries left.`);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={step === 'email' ? send : verify} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {step === 'email' ? (
        <Field label="Work e-mail" error={error}>
          <input className={'input' + (error ? ' bad' : '')} type="email" name="admin-email" autoComplete="email" value={email} onChange={e => { setEmail(e.target.value); setError(''); }} placeholder="you@sigmanix.com" />
        </Field>
      ) : (
        <>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>We sent a 6-digit code to {email}. It expires in 10 minutes.</p>
          <CodeBoxes value={code} length={6} error={!!error} />
          <input className="input" name="admin-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus aria-label="6-digit code" value={code} disabled={tries >= MAX_TRIES} onChange={e => { setCode(e.target.value.replace(/\D/g, '')); setError(''); }} placeholder={api.isMock ? `Demo code: ${DEMO.adminOtp}` : 'Type the code'} />
          {error && <span className="fh-err">{error}</span>}
        </>
      )}
      <button className="btn btn-primary btn-block" type="submit" disabled={busy || (step === 'code' && tries >= MAX_TRIES)}>{busy ? 'Please wait…' : step === 'email' ? 'Send code' : 'Sign in'}</button>
      {step === 'code' && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn" style={{ border: 0, background: 'none', color: 'var(--green)' }} disabled={!!resendIn} onClick={() => send()}>{resendIn ? `Resend in ${resendIn}s` : 'Resend code'}</button>
          <button type="button" className="btn" style={{ border: 0, background: 'none', color: 'var(--green)' }} onClick={() => { setStep('email'); setCode(''); setError(''); }}>Use a different e-mail</button>
        </div>
      )}
      {step === 'email' && api.isMock && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="tiny muted">Demo accounts (code {DEMO.adminOtp}). Any other e-mail is refused.</span>
          {ADMIN_USERS.map(u => (
            <button key={u.email} type="button" onClick={() => { setEmail(u.email); setError(''); }} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, border: '1px solid var(--line)', background: email === u.email ? 'var(--saffron-soft)' : '#fff', borderRadius: 12, padding: '8px 12px', fontSize: 13, textAlign: 'left', color: 'var(--ink)' }}>
              <b style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.email}</b><span className="muted">{u.title}</span>
            </button>
          ))}
        </div>
      )}
    </form>
  );
}

export function ResetDemo() {
  const [done, setDone] = useState(false);
  if (!api.isMock) return null;
  return (
    <button type="button" className="tiny" onClick={() => { resetDemo(); setDone(true); }}
      style={{ alignSelf: 'center', background: 'none', border: 0, color: 'var(--muted)', textDecoration: 'underline', cursor: 'pointer' }}>
      {done ? 'Demo data reset' : 'Reset all demo data (orders, menu, staff)'}
    </button>
  );
}
