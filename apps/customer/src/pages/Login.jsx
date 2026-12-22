import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Icon, Keypad, CodeBoxes, Logo, ByCompany, Field } from '@foodhub/ui';
import { companyForEmail } from '@foodhub/data';
import { api, DEMO } from '@foodhub/api';
import { useStore } from '../store.jsx';
import { StaffSignIn, AdminSignIn, ResetDemo } from './LoginWork.jsx';

const TABS = [['customer', 'Customer', 'user'], ['staff', 'Staff', 'chef'], ['admin', 'Admin', 'shield']];

const MAX_TRIES = 5;

// Steps: phone -> otp -> (new users) profile. A work e-mail is linked straight away, no e-mail code.
export default function Login() {
  const nav = useNavigate();
  const loc = useLocation();
  const back = loc.state?.from || '/home';
  const { setUser } = useStore();
  const [params, setParams] = useSearchParams();
  const as = TABS.some(t => t[0] === params.get('as')) ? params.get('as') : 'customer';
  const pickTab = id => setParams(id === 'customer' ? {} : { as: id }, { replace: true });
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState('phone');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tries, setTries] = useState(0);
  const [resendIn, setResendIn] = useState(0);
  const [draft, setDraft] = useState(null); // user being built
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const valid = /^[6-9]\d{9}$/.test(phone);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function send() {
    if (!valid) { setError('Enter a 10-digit mobile number starting with 6, 7, 8 or 9'); return; }
    setBusy(true); setError('');
    try { await api.sendOtp('+91' + phone); setStep('otp'); setCode(''); setTries(0); setResendIn(30); }
    catch (e) { setError(e.message); }
    setBusy(false);
  }

  function finish(u) { setUser(u); nav(back, { replace: true }); }

  async function key(k) {
    if (busy) return;
    if (k === 'del') { setCode(c => c.slice(0, -1)); setError(''); return; }
    if (k === 'clr') { setCode(''); setError(''); return; }
    if (tries >= MAX_TRIES) return;
    const next = (code + k).slice(0, 4);
    setCode(next);
    if (next.length < 4) return;
    setBusy(true);
    try {
      const res = await api.verifyOtp('+91' + phone, next);
      if (res.isNew) { setDraft(res.user); setStep('profile'); setCode(''); }
      else finish(res.user);
    } catch (e) {
      const t = tries + 1;
      setTries(t); setCode('');
      setError(t >= MAX_TRIES ? 'Too many wrong codes. Ask for a new code.' : `${e.message} ${MAX_TRIES - t} ${MAX_TRIES - t === 1 ? 'try' : 'tries'} left.`);
    }
    setBusy(false);
  }

  async function saveProfile() {
    if (name.trim().length < 2) { setError('Tell us your name so the runner can find you'); return; }
    const em = email.trim();
    if (!em) { finish({ ...draft, name: name.trim() }); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { setError('That e-mail does not look right'); return; }
    setBusy(true); setError('');
    try { const res = await api.linkWorkEmail(em); finish({ ...draft, name: name.trim(), email: em.toLowerCase(), companyId: res.companyId, company: res.company }); }
    catch (e) { setError(e.message); }
    setBusy(false);
  }

  async function resend() {
    setBusy(true);
    try { await api.sendOtp('+91' + phone); setTries(0); setError(''); setCode(''); setResendIn(30); }
    catch (e) { setError(e.message); }
    setBusy(false);
  }

  const heads = {
    phone: ['Log in to order', 'Use your mobile number. Work e-mail users get their company meal credit automatically.'],
    otp: ['Enter the code', `We sent a 4-digit code to +91 ${phone}.`],
    profile: ['Welcome to FoodHub', 'One quick step. Add your work e-mail to use your company meal credit.'],
  };
  const company = companyForEmail(email);
  const head = as === 'staff' ? ['Staff sign-in', 'Pick the screen for this device, then enter your 4-digit PIN. Each PIN opens only the screens your role allows.']
    : as === 'admin' ? ['Admin sign-in', 'Cafeteria admins, managers and company HR or finance teams sign in with their approved work e-mail.']
    : heads[step];

  return (
    <div className="screen login-layout" style={{ background: 'var(--cream)' }}>
      <div className="login-brand" style={{ background: 'var(--green)', color: 'var(--on-dark)', padding: '28px 24px 36px', borderRadius: '0 0 32px 32px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Logo size={26} dark /><ByCompany height={30} dark /></span>
          {as === 'customer' && step !== 'phone' && <span className="tiny" style={{ color: 'var(--on-dark-2)' }}>Step {['phone', 'otp', 'profile'].indexOf(step) + 1} of {draft ? 3 : 2}</span>}
        </div>
        <h1 className="h1" style={{ color: 'var(--on-dark)', fontSize: 30 }}>{head[0]}</h1>
        <p style={{ margin: 0, color: '#C9D8CF', lineHeight: 1.5 }}>{head[1]}</p>
        {as === 'customer' && <ul className="login-perks desk-only">
          {[['desk', 'Food at your desk', 'Floor runs every 15 minutes, no queue'], ['building', 'Company meal credit', 'Applied automatically at checkout'], ['users', 'Group and meeting orders', 'One link for the whole team'], ['gift', 'Lunch Club', 'Points, streaks and a daily spin']].map(([i, t, d]) => (
            <li key={t}><span><Icon name={i} size={20} color="var(--saffron)" /></span><span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b>{t}</b><span style={{ color: '#C9D8CF', fontSize: 14 }}>{d}</span></span></li>
          ))}
        </ul>}
      </div>
      <div className="pad login-form" style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }}>
        <div role="tablist" aria-label="Sign in as" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 4, padding: 4, background: 'var(--cream-2)', borderRadius: 16 }}>
          {TABS.map(([id, label, icon]) => (
            <button key={id} type="button" role="tab" aria-selected={as === id} data-tab={id} onClick={() => pickTab(id)}
              style={{ height: 40, border: 0, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontWeight: 700, fontSize: 14, background: as === id ? '#fff' : 'transparent', color: as === id ? 'var(--green)' : 'var(--muted)', boxShadow: as === id ? '0 1px 4px rgba(0,0,0,.08)' : 'none' }}>
              <Icon name={icon} size={16} />{label}
            </button>
          ))}
        </div>

        {as === 'staff' && <StaffSignIn screen={params.get('screen')} />}
        {as === 'admin' && <AdminSignIn />}
        {as !== 'customer' && <ResetDemo />}

        {as === 'customer' && step === 'phone' && (
          <>
            <label className="label">Mobile number
              <span style={{ display: 'flex', gap: 8 }}>
                <span className="input" style={{ width: 70, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>+91</span>
                <input className={'input' + (error ? ' bad' : '')} inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="98765 43210" value={phone}
                  onChange={e => { setPhone(e.target.value.replace(/\D/g, '')); setError(''); }} onKeyDown={e => { if (e.key === 'Enter') send(); }} />
              </span>
            </label>
            {error && <span className="fh-err">{error}</span>}
            <button className="btn btn-primary btn-block" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send code'}</button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--muted)', fontSize: 13 }}><span style={{ flex: 1, height: 1, background: 'var(--line)' }} />or<span style={{ flex: 1, height: 1, background: 'var(--line)' }} /></div>
            <button className="btn btn-block" onClick={() => { setUser(null); nav('/home'); }}><Icon name="user" size={18} />Continue as guest</button>
            <div className="notice info"><Icon name="info" size={16} /><span>Guests can order pickup or dine-in and pay by UPI or card. Desk delivery, meal credit, group orders and meeting food need a login.</span></div>
            {api.isMock && <span className="tiny muted" style={{ textAlign: 'center', lineHeight: 1.6 }}>Demo: 98765 43210 is Venu (Sigmanix, meal credit). Any other number signs up as a new user. Code {DEMO.customerOtp}.</span>}
            <p className="tiny muted" style={{ marginTop: 'auto', textAlign: 'center', lineHeight: 1.5 }}>By continuing you agree to the FoodHub terms and privacy policy.</p>
          </>
        )}

        {as === 'customer' && step === 'otp' && (
          <>
            <div className={error ? 'shake' : ''}><CodeBoxes value={code} error={!!error} /></div>
            <span style={{ textAlign: 'center', fontSize: 13, color: error ? 'var(--nonveg)' : 'var(--muted)', minHeight: 18 }}>
              {error || (busy ? 'Checking…' : api.isMock ? `Demo code: ${DEMO.customerOtp}` : 'The code expires in 5 minutes')}
            </span>
            <div style={{ opacity: tries >= MAX_TRIES ? .4 : 1, pointerEvents: tries >= MAX_TRIES ? 'none' : 'auto' }}><Keypad onKey={key} /></div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn" style={{ border: 0, background: 'none', color: resendIn ? 'var(--muted)' : 'var(--green)' }} disabled={!!resendIn || busy} onClick={resend}>{resendIn ? `Resend in 0:${String(resendIn).padStart(2, '0')}` : 'Resend code'}</button>
              <button className="btn" style={{ border: 0, background: 'none', color: 'var(--green)' }} onClick={() => { setStep('phone'); setCode(''); setError(''); }}>Change number</button>
            </div>
          </>
        )}

        {as === 'customer' && step === 'profile' && (
          <>
            <Field label="Your name" error={error && name.trim().length < 2 ? error : ''}>
              <input className="input" autoComplete="name" value={name} onChange={e => { setName(e.target.value); setError(''); }} placeholder="e.g. Aparna" autoFocus />
            </Field>
            <Field label="Work e-mail (optional)" hint={company ? `${company.name} gives ₹${company.amount} meal credit a day.` : 'Only e-mails from companies on our list get meal credit.'} error={error && name.trim().length >= 2 ? error : ''}>
              <input className="input" type="email" autoComplete="email" value={email} onChange={e => { setEmail(e.target.value); setError(''); }} placeholder="you@company.com" />
            </Field>
            {company && <div className="notice good pop"><Icon name="building" size={16} /><span>{company.name} found. Meal credit is added to your account as soon as you continue.</span></div>}
            <button className="btn btn-primary btn-block" disabled={busy} onClick={saveProfile} style={{ marginTop: 'auto' }}>{busy ? 'Please wait…' : 'Start ordering'}</button>
            {api.isMock && <span className="tiny muted" style={{ textAlign: 'center' }}>Demo company domains: sigmanix.com, brightpath.in, kavyadesign.in, northline.co.in</span>}
          </>
        )}
      </div>
    </div>
  );
}
