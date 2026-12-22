import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ByCompany } from '@foodhub/ui';
import { useStore } from '../store.jsx';

export default function Splash() {
  const [run, setRun] = useState(0);
  const { user } = useStore();
  return (
    <div className="splash">
      <div className="sp-orbit" aria-hidden="true" style={{ position: 'absolute', width: 560, height: 560, left: 'calc(50% - 280px)', top: 60, borderRadius: '50%', border: '1px dashed rgba(253,186,77,.25)' }}>
        <div style={{ position: 'absolute', left: 270, top: -10, width: 20, height: 20, borderRadius: 10, background: 'var(--saffron)' }} />
        <div style={{ position: 'absolute', left: -8, top: 270, width: 14, height: 14, borderRadius: 7, background: 'var(--coral)' }} />
        <div style={{ position: 'absolute', right: 30, bottom: 70, width: 10, height: 10, borderRadius: 5, background: 'var(--mint)' }} />
      </div>
      <div key={run} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, position: 'relative' }}>
        <svg width="168" height="150" viewBox="0 0 168 150" aria-hidden="true">
          <path className="sp-steam" style={{ animationDelay: '1.1s' }} d="M62 46c-8-10 8-16 0-28" fill="none" stroke="#FDBA4D" strokeWidth="4" strokeLinecap="round" />
          <path className="sp-steam" style={{ animationDelay: '1.4s' }} d="M84 40c-8-10 8-16 0-28" fill="none" stroke="#FDBA4D" strokeWidth="4" strokeLinecap="round" />
          <path className="sp-steam" style={{ animationDelay: '1.7s' }} d="M106 46c-8-10 8-16 0-28" fill="none" stroke="#FDBA4D" strokeWidth="4" strokeLinecap="round" />
          <path className="sp-draw" d="M14 70h140c0 40-30 66-70 66S14 110 14 70z" fill="none" stroke="#F4F1E8" strokeWidth="6" strokeLinejoin="round" />
          <path className="sp-draw" style={{ animationDelay: '.5s' }} d="M50 144h68" fill="none" stroke="#F4F1E8" strokeWidth="6" strokeLinecap="round" />
          <circle className="sp-pop" style={{ animationDelay: '.9s', transformOrigin: '62px 70px' }} cx="62" cy="70" r="9" fill="#E8634A" />
          <circle className="sp-pop" style={{ animationDelay: '1s', transformOrigin: '86px 66px' }} cx="86" cy="66" r="11" fill="#8FD3A8" />
          <circle className="sp-pop" style={{ animationDelay: '1.1s', transformOrigin: '110px 70px' }} cx="110" cy="70" r="8" fill="#FDBA4D" />
        </svg>
        <div className="sp-up" style={{ animationDelay: '1.2s', font: '800 54px/1 var(--display)', letterSpacing: -1.5 }}>Food<span style={{ color: 'var(--saffron)' }}>Hub</span></div>
        <p className="sp-up" style={{ animationDelay: '1.5s', margin: 0, fontSize: 16, lineHeight: 1.5, textAlign: 'center', color: '#C9D8CF', maxWidth: 260 }}>Fresh from our kitchen to your table, desk or counter.</p>
        <div className="sp-up" style={{ animationDelay: '1.7s', width: 180, height: 6, borderRadius: 3, background: 'rgba(244,241,232,.15)', overflow: 'hidden' }}>
          <div className="sp-fill" style={{ animationDelay: '1.8s', height: 6, width: 0, background: 'var(--saffron)', borderRadius: 3 }} />
        </div>
      </div>
      <div className="sp-up" style={{ animationDelay: '3.2s', position: 'absolute', left: 24, right: 24, bottom: 48, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
        <Link to={user ? '/home' : '/login'} className="btn btn-saffron btn-block" style={{ maxWidth: 420 }}>{user ? `Continue as ${user.name}` : 'Start ordering'}</Link>
        <div style={{ display: 'flex', gap: 18, alignItems: 'center', fontSize: 13, color: 'var(--on-dark-2)' }}>
          <ByCompany height={18} dark />
          <button onClick={() => setRun(r => r + 1)} style={{ background: 'none', border: '1px solid rgba(244,241,232,.3)', color: 'var(--on-dark)', borderRadius: 16, height: 32, padding: '0 14px', fontSize: 13 }}>Replay animation</button>
        </div>
      </div>
    </div>
  );
}
