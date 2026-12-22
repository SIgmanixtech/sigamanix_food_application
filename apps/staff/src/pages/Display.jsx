import React, { useEffect, useState } from 'react';
import { Logo, ByCompany, rupees } from '@foodhub/ui';
import { byId, SPECIAL_ID, isAvailable } from '@foodhub/data';
import { useBoard, isDesk } from '../lib/board.js';

// TV at the pickup counter. Kept on screen all day; no login and no customer names, only order numbers.
export default function Display() {
  const [board] = useBoard();
  const [promo, setPromo] = useState(0);
  const [clock, setClock] = useState(new Date());
  const special = byId(SPECIAL_ID);
  const promos = [
    isAvailable(special) && !board.soldOut.includes(SPECIAL_ID) ? `Today's special: Hyderabadi ${special.name} · ${rupees(special.price)}` : `Today's ${special.name} is sold out. Pre-order tomorrow before 11 AM.`,
    'Pre-order lunch before 11 AM and skip this queue',
    'Scan the QR on your table to order without waiting',
    'Show your 4-digit pickup code at the counter to collect'
  ];

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    const pr = setInterval(() => setPromo(x => (x + 1) % promos.length), 8000);
    return () => { clearInterval(t); clearInterval(pr); };
  }, [promos.length]);

  const counter = board.tickets.filter(t => !isDesk(t));
  const prep = counter.filter(t => t.status === 'cooking' || t.status === 'new').sort((a, b) => a.createdAt - b.createdAt).map(t => t.no);
  const readyT = counter.filter(t => t.status === 'ready').sort((a, b) => b.readyAt - a.readyAt);
  const ready = readyT.slice(0, 9).map(t => t.no);
  const fresh = readyT[0] && Date.now() - readyT[0].readyAt < 20000 ? readyT[0].no : null;
  const num = n => (n.startsWith('C') ? n : '#' + n.replace('FH-', ''));

  return (
    <div className="dark pickup-tv" style={{ height: '100dvh', display: 'flex', flexDirection: 'column', padding: '3vh 3vw', gap: '3vh', overflow: 'hidden' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 28 }}><Logo size={44} dark suffix="Pickup" /><ByCompany height={56} dark /></span>
        <span style={{ font: '800 44px var(--display)' }}>{clock.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
      </header>
      <div className="pickup-cols" style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '3vw', minHeight: 0 }}>
        <section style={{ background: 'rgba(244,241,232,.06)', borderRadius: 32, padding: '3vh 2vw', display: 'flex', flexDirection: 'column', gap: '2vh', overflow: 'hidden' }}>
          <h2 style={{ margin: 0, font: '700 36px var(--display)', color: 'var(--on-dark-2)' }}>Preparing</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.6vh 1.5vw', alignContent: 'start' }}>
            {prep.map(n => <div key={n} style={{ font: '800 clamp(32px, 4.4vw, 64px) var(--display)', color: 'var(--on-dark)', opacity: .8 }}>{num(n)}</div>)}
            {!prep.length && <span style={{ fontSize: 24, color: 'var(--on-dark-2)' }}>Nothing cooking</span>}
          </div>
        </section>
        <section style={{ background: 'var(--saffron)', color: 'var(--ink)', borderRadius: 32, padding: '3vh 2vw', display: 'flex', flexDirection: 'column', gap: '2vh', overflow: 'hidden' }}>
          <h2 style={{ margin: 0, font: '800 40px var(--display)' }}>Ready · please collect</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.6vh 1.5vw', alignContent: 'start' }}>
            {ready.map(n => (
              <div key={n} className={n === fresh ? 'ready-in' : ''} style={{ font: '800 clamp(40px, 5.6vw, 84px) var(--display)', background: n === fresh ? 'var(--green)' : 'transparent', color: n === fresh ? 'var(--saffron)' : 'var(--ink)', borderRadius: 20, textAlign: 'center', padding: '0.5vh 0' }}>{num(n)}</div>
            ))}
          </div>
        </section>
      </div>
      <footer style={{ background: 'rgba(244,241,232,.08)', borderRadius: 24, padding: '2.2vh 2vw', font: '600 clamp(18px, 2vw, 30px) var(--body)', color: 'var(--on-dark)' }} aria-live="polite">{promos[promo]}</footer>
    </div>
  );
}
