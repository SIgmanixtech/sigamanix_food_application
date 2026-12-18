import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, usePersisted } from '@foodhub/ui';
import { todayKey } from '@foodhub/data';
import { BottomNav } from '../components.jsx';
import { useStore, VOUCHERS } from '../store.jsx';

const PRIZES = [['Free chai', '#FDBA4D'], ['10% off', '#8FD3A8'], ['2x points', '#F4F1E8'], ['Free samosa', '#E8B85C'], ['Mystery treat', '#F4C08A'], ['+20 pts', '#CFE5D7']];
const POLL = [['Hyderabadi Haleem bowl', 42], ['Paneer tikka wrap', 31], ['Ragi dosa platter', 27]];
const BADGES = [
  ['Dosa Don', '#FDBA4D', 1, 'M4 14c4-8 12-9 16-3-5 4-11 5-16 3z'],
  ['Early Bird', '#8FD3A8', 1, 'M12 3v3M5 8l2 2M19 8l-2 2M4 16h16M7 16a5 5 0 0 1 10 0'],
  ['Green Plate', '#CFE5D7', 1, 'M6 18c0-8 6-12 13-12 0 7-4 13-12 13M6 18l6-6'],
  ['Floor Captain', '#EFECE2', 0.45, 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M16 11a3 3 0 1 0 0-6M16 15c3 0 6 2 6 5']
];

export default function Rewards() {
  const { points, setPoints, user, orderedToday, spin: lastSpin, setSpin, vouchers, setVouchers } = useStore();
  const spunToday = lastSpin && lastSpin.date === todayKey();
  const [rot, setRot] = useState(spunToday ? 360 - (PRIZES.findIndex(p => p[0] === lastSpin.prize) * 60 + 30) : 0);
  const [spinning, setSpinning] = useState(false);
  const result = spunToday ? lastSpin.prize : '';
  const [vote, setVote] = usePersisted('fh.vote', null);
  const canSpin = !!user && orderedToday && !spunToday;
  const open = vouchers.filter(v => !v.used && VOUCHERS[v.prize]?.kind !== 'instant');
  const cx = 110, cy = 110, r = 104;
  const pt = (deg, rr) => { const a = (deg - 90) * Math.PI / 180; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; };
  const votes = POLL.map(([, v], i) => v + (vote === i ? 1 : 0));
  const sum = votes.reduce((a, b) => a + b, 0);

  function spin() {
    if (spinning || !canSpin) return;
    const k = Math.floor(Math.random() * 6);
    const prize = PRIZES[k][0];
    setSpinning(true);
    setRot(r0 => r0 + 360 * 5 + (360 - (k * 60 + 30)) - (r0 % 360));
    setTimeout(() => {
      setSpinning(false);
      setSpin({ date: todayKey(), prize });
      if (VOUCHERS[prize].kind === 'instant') setPoints(p => p + 20);
      else setVouchers(v => [{ id: 'V' + Date.now(), prize, won: Date.now(), used: null }, ...v]);
    }, 3300);
  }
  const spinLabel = spinning ? 'Spinning…' : spunToday ? 'Come back tomorrow' : !user ? 'Log in to play' : !orderedToday ? 'Order today to unlock' : 'Spin';

  return (
    <div className="screen with-nav wide">
      <div className="topbar" style={{ justifyContent: 'space-between' }}>
        <h1 className="h1">Lunch Club</h1>
        <span style={{ height: 36, padding: '0 14px', borderRadius: 18, background: 'var(--green)', color: 'var(--saffron)', display: 'flex', alignItems: 'center', font: '700 15px var(--display)' }}>{points} pts</span>
      </div>
      <div className="masonry" style={{ padding: '8px 16px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <svg width="38" height="44" viewBox="0 0 38 44" aria-hidden="true"><path d="M19 2c4 10 16 14 16 26a16 16 0 0 1-32 0c0-7 4-11 7-14 0 5 3 8 5 8-2-8 0-14 4-20z" fill="#E8634A" /><path d="M19 22c2 5 8 7 8 13a8 8 0 0 1-16 0c0-4 4-6 8-13z" fill="#FDBA4D" /></svg>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <b style={{ font: '700 16px var(--display)' }}>3-day lunch streak</b>
            <div style={{ display: 'flex', gap: 6 }}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d, i) => <span key={d} style={{ flex: 1, height: 28, borderRadius: 8, background: i < 3 ? 'var(--coral)' : 'var(--cream-2)', color: i < 3 ? '#fff' : 'var(--muted)', fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{d}</span>)}</div>
            <span className="tiny muted">Order Thu and Fri to win a free chai</span>
          </div>
        </div>
        <div style={{ background: 'var(--green)', color: 'var(--on-dark)', borderRadius: 24, padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ alignSelf: 'stretch', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><b style={{ font: '700 17px var(--display)' }}>Spin of the day</b><span className="tiny" style={{ color: 'var(--on-dark-2)' }}>1 spin per lunch order</span></div>
          <div style={{ position: 'relative', width: 220, height: 232 }}>
            <svg width="24" height="22" viewBox="0 0 24 22" aria-hidden="true" style={{ position: 'absolute', left: 98, top: 0, zIndex: 2 }}><path d="M2 2h20L12 20z" fill="#FDBA4D" stroke="#0F3B2C" strokeWidth="2" /></svg>
            <svg width="220" height="220" viewBox="0 0 220 220" role="img" aria-label="Prize wheel" style={{ position: 'absolute', top: 12, left: 0 }}>
              <g style={{ transformOrigin: '110px 110px', transform: `rotate(${rot}deg)`, transition: 'transform 3.2s cubic-bezier(.15,.85,.2,1)' }}>
                {PRIZES.map(([label, fill], i) => {
                  const [x0, y0] = pt(i * 60, r), [x1, y1] = pt(i * 60 + 60, r), [tx, ty] = pt(i * 60 + 30, 66);
                  return (
                    <g key={label}>
                      <path d={`M${cx} ${cy}L${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}Z`} fill={fill} stroke="#0F3B2C" strokeWidth="2" />
                      <text x={tx} y={ty} transform={`rotate(${i * 60 - 60} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="central" fontFamily="Inter" fontWeight="600" fontSize="11" fill="#1E2A22">{label}</text>
                    </g>
                  );
                })}
              </g>
              <circle cx="110" cy="110" r="22" fill="#0F3B2C" stroke="#F4F1E8" strokeWidth="3" />
              <text x="110" y="111" textAnchor="middle" dominantBaseline="central" fontFamily="Bricolage Grotesque" fontWeight="800" fontSize="13" fill="#FDBA4D">FH</text>
            </svg>
          </div>
          {result && !spinning && <div className="pop" style={{ font: '700 16px var(--display)', color: 'var(--saffron)', textAlign: 'center' }} aria-live="polite">You won: {result}{VOUCHERS[result].kind !== 'instant' ? ' · use it at checkout' : ''}</div>}
          {!user ? <Link to="/login" className="btn btn-saffron" style={{ height: 48, padding: '0 32px', borderRadius: 24 }}>{spinLabel}</Link>
            : !orderedToday && !spunToday ? <Link to="/home" className="btn btn-saffron" style={{ height: 48, padding: '0 32px', borderRadius: 24 }}><Icon name="lock" size={16} />{spinLabel}</Link>
              : <button className="btn btn-saffron" style={{ height: 48, padding: '0 32px', borderRadius: 24 }} onClick={spin} disabled={!canSpin || spinning}>{spinLabel}</button>}
        </div>
        {open.length > 0 && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <b style={{ font: '700 16px var(--display)' }}>Rewards to use</b>
            {open.map(v => <div key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Icon name="tag" size={18} color="var(--saffron-line)" /><span style={{ flex: 1, fontWeight: 600, fontSize: 14 }}>{VOUCHERS[v.prize].label || v.prize}</span><span className="tiny muted">Won {new Date(v.won).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span></div>)}
            <span className="tiny muted">Pick one at checkout. One reward per order.</span>
          </div>
        )}
        <h2 className="h2">Vote Friday's special</h2>
        {POLL.map(([label], i) => {
          const pct = vote === null ? 0 : Math.round(votes[i] / sum * 100);
          return (
            <button key={label} onClick={() => setVote(v => (v === i ? null : i))} aria-pressed={vote === i} style={{ position: 'relative', height: 48, borderRadius: 14, border: `1.5px solid ${vote === i ? 'var(--green)' : 'var(--line)'}`, background: '#fff', overflow: 'hidden', padding: 0, fontSize: 14 }}>
              <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: pct + '%', background: '#FDE7BF', transition: 'width .6s' }} />
              <span style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', padding: '0 14px' }}><span>{label}</span><b>{vote === null ? '' : pct + '%'}</b></span>
            </button>
          );
        })}
        <h2 className="h2">Your badges</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
          {BADGES.map(([label, bg, op, d]) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: op }}>
              <span style={{ width: 56, height: 56, borderRadius: 28, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1E2A22" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg></span>
              <span style={{ fontSize: 11, fontWeight: 600, textAlign: 'center' }}>{label}</span>
            </div>
          ))}
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
