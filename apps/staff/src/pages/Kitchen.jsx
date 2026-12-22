import React, { useEffect, useMemo, useState } from 'react';
import { Logo, Modal, Icon, Switch, useToast } from '@foodhub/ui';
import { STATIONS, MENU, floorRunSlots, fmtMins } from '@foodhub/data';
import { useBoard, setStatus, isDesk } from '../lib/board.js';
import { StaffBadge } from '../lib/session.jsx';

const TYPE_STYLE = t => t.startsWith('Desk') ? 'good' : t.startsWith('Pickup') ? 'warn' : t.startsWith('Dine') ? 'info' : 'plain';
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function Kitchen({ staff }) {
  const toast = useToast();
  const [board, update] = useBoard();
  const [station, setStation] = useState('All');
  const [done, setDone] = useState({});
  const [, tick] = useState(0);
  const [allergyFor, setAllergyFor] = useState(null);
  const [checked, setChecked] = useState(false);
  const [soldOutOpen, setSoldOutOpen] = useState(false);

  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []);

  const live = board.tickets.filter(t => t.status === 'cooking' || t.status === 'new').sort((a, b) => a.createdAt - b.createdAt);
  const inStation = (t, s) => s === 'All' || t.items.some(i => i[2] === s);
  const allDay = useMemo(() => {
    const c = {};
    live.forEach(t => t.items.forEach(i => { if (station === 'All' || i[2] === station) c[i[0]] = (c[i[0]] || 0) + i[1]; }));
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [live, station]);
  const deskWaiting = board.tickets.filter(t => isDesk(t) && (t.status === 'cooking' || t.status === 'ready')).length;
  const run = floorRunSlots(new Date(), 1)[0];
  const avg = live.length ? Math.round(live.reduce((s, t) => s + (Date.now() - t.createdAt) / 1000, 0) / live.length) : 0;
  const last = board.last ? board.tickets.find(t => t.no === board.last) : null;

  // App orders arrive as new; accepting them closes the customer's free-cancel window.
  function accept(t) {
    update(setStatus(t.no, 'cooking', { acceptedAt: Date.now(), acceptedBy: staff.name }));
    toast(`#${t.no} accepted · the customer can no longer cancel`);
  }
  function bump(t) {
    if (t.status === 'new') { accept(t); return; }
    if (t.allergy && allergyFor !== t.no) { setAllergyFor(t.no); setChecked(false); return; }
    update(b => ({ ...setStatus(t.no, 'ready', { readyAt: Date.now(), bumpedBy: staff.name })(b), bumped: b.bumped + 1, last: t.no }));
    setAllergyFor(null);
    toast(`#${t.no} ready${isDesk(t) ? ' for the floor run' : ' on the pickup screen'}`);
  }
  function recall() {
    if (!last || last.status !== 'ready') return;
    update(b => ({ ...setStatus(last.no, 'cooking', { readyAt: null })(b), bumped: b.bumped - 1, last: null }));
    toast(`#${last.no} is back on the board`, 'info');
  }
  const allergyTicket = live.find(t => t.no === allergyFor);

  return (
    <div className="dark kds-root" style={{ height: '100dvh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <header className="kds-head" style={{ minHeight: 72, flex: 'none', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 16, padding: '10px 24px', borderBottom: '1px solid rgba(244,241,232,.12)' }}>
        <Logo size={22} dark suffix="Kitchen" by />
        <nav className="kds-stations noscroll" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} aria-label="Stations">
          {STATIONS.map(s => {
            const n = live.filter(t => inStation(t, s)).length, on = s === station;
            return <button key={s} onClick={() => setStation(s)} aria-pressed={on} style={{ height: 44, padding: '0 16px', borderRadius: 22, border: 0, background: on ? 'var(--saffron)' : 'rgba(244,241,232,.08)', color: on ? 'var(--ink)' : 'var(--on-dark)', fontWeight: 600, fontSize: 15 }}>{s} <span style={{ opacity: .7 }}>{n}</span></button>;
          })}
        </nav>
        <div className="kds-stats" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 18, fontSize: 14, color: '#C9D8CF', flexWrap: 'wrap' }}>
          <span>Avg wait <b style={{ color: 'var(--on-dark)' }}>{fmt(avg)}</b></span>
          <span>Bumped <b style={{ color: 'var(--mint)' }}>{board.bumped}</b></span>
          <span style={{ font: '700 22px var(--display)', color: 'var(--on-dark)' }}>{new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
          <StaffBadge staff={staff} />
        </div>
      </header>
      <div className="kds-body" style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <main className="kds-grid noscroll" style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
          {live.filter(t => inStation(t, station)).map(t => {
            const s = Math.round((Date.now() - t.createdAt) / 1000);
            const color = s >= 600 ? 'var(--coral)' : s >= 360 ? 'var(--saffron)' : '#3FAE6A';
            const items = t.items.filter(i => station === 'All' || i[2] === station);
            const allDone = items.every((_, k) => done[t.no + k]);
            return (
              <article key={t.no} className="ticket rise" style={{ borderTopColor: color }}>
                <div style={{ padding: '12px 14px 10px', display: 'flex', justifyContent: 'space-between', gap: 8, borderBottom: '1px dashed var(--line-2)' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><b style={{ font: '800 20px var(--display)' }}>#{t.no}</b><span className={'tag ' + TYPE_STYLE(t.type)}>{t.type}</span></div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}><span className={s >= 600 ? 'blink' : ''} style={{ font: '800 22px var(--display)', fontVariantNumeric: 'tabular-nums', color: s >= 600 ? 'var(--nonveg)' : 'var(--ink)' }}>{fmt(s)}</span><span className="tiny muted">{t.channel}</span></div>
                </div>
                <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  {items.map((i, k) => {
                    const key = t.no + k, d = !!done[key];
                    return (
                      <button key={key} onClick={() => setDone(x => ({ ...x, [key]: !d }))} style={{ textAlign: 'left', background: 'none', border: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2, opacity: d ? .45 : 1 }}>
                        <span style={{ fontSize: 16, fontWeight: 700, textDecoration: d ? 'line-through' : 'none' }}><span style={{ color: '#C2410C' }}>{i[1]}×</span> {i[0]}</span>
                        {i[3] && <span className="small muted">{i[3]}</span>}
                        {i[4] && <span className="small" style={{ fontStyle: 'italic', color: '#7A4E00' }}>“{i[4]}”</span>}
                      </button>
                    );
                  })}
                  {station !== 'All' && items.length < t.items.length && <span className="tiny muted">+ {t.items.length - items.length} item(s) at other stations</span>}
                  {t.allergy && <span style={{ fontSize: 12, fontWeight: 700, color: '#fff', background: 'var(--nonveg)', borderRadius: 8, padding: '5px 8px', alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="alert" size={14} />ALLERGY · {t.allergy}</span>}
                </div>
                <button onClick={() => bump(t)} style={{ height: 52, border: 0, background: t.status === 'new' ? 'var(--saffron)' : allDone ? 'var(--veg)' : 'var(--green)', color: t.status === 'new' ? 'var(--ink)' : allDone ? '#fff' : 'var(--saffron)', fontWeight: 700, fontSize: 16 }}>{t.status === 'new' ? 'New · Accept and start' : 'Bump · Ready'}</button>
              </article>
            );
          })}
          {!live.filter(t => inStation(t, station)).length && (
            <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: 60, color: 'var(--on-dark-2)' }}>
              <Icon name="check" size={44} color="var(--mint)" /><b style={{ font: '700 20px var(--display)', color: 'var(--on-dark)' }}>All clear{station !== 'All' ? ` at ${station}` : ''}</b><span>New tickets appear here the moment they are paid.</span>
            </div>
          )}
        </main>
        <aside className="kds-side noscroll" style={{ width: 260, flex: 'none', borderLeft: '1px solid rgba(244,241,232,.12)', padding: 20, display: 'flex', flexDirection: 'column', gap: 18, overflowY: 'auto' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--saffron)' }}>All-day</span>
            {allDay.map(([n, c]) => <div key={n} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 15 }}><span>{n}</span><b style={{ font: '800 22px var(--display)' }}>{c}</b></div>)}
            {!allDay.length && <span className="small" style={{ color: 'var(--on-dark-2)' }}>Nothing to cook</span>}
          </div>
          <div style={{ background: 'rgba(244,241,232,.08)', borderRadius: 16, padding: 14 }}><div className="tiny" style={{ color: 'var(--on-dark-2)' }}>Next floor run</div><div style={{ font: '800 24px var(--display)' }}>{run ? fmtMins(run.at) : '—'}</div><div className="small" style={{ color: 'var(--saffron)' }}>{deskWaiting} desk orders to pack</div></div>
          <div style={{ background: 'rgba(244,241,232,.08)', borderRadius: 16, padding: 14 }}><div className="tiny" style={{ color: 'var(--on-dark-2)' }}>Lunch pre-orders</div><div style={{ font: '800 24px var(--display)' }}>38 biryanis</div><div className="small" style={{ color: '#C9D8CF' }}>Batch fires at 12:50</div></div>
          <button onClick={() => setSoldOutOpen(true)} style={{ height: 48, borderRadius: 24, border: 0, background: 'rgba(232,99,74,.2)', color: '#FFB4A6', fontWeight: 600 }}>Mark sold out{board.soldOut.length ? ` · ${board.soldOut.length}` : ''}</button>
          <button onClick={recall} disabled={!last || last.status !== 'ready'} style={{ marginTop: 'auto', height: 48, borderRadius: 24, border: '1.5px solid rgba(244,241,232,.3)', background: 'none', color: 'var(--on-dark)', fontWeight: 600, opacity: last && last.status === 'ready' ? 1 : .5 }}>{last && last.status === 'ready' ? `Recall #${last.no}` : 'Recall last ticket'}</button>
        </aside>
      </div>

      {allergyTicket && (
        <Modal title={`Allergy check · #${allergyTicket.no}`} sub={`Customer allergy: ${allergyTicket.allergy}`} onClose={() => setAllergyFor(null)}
          footer={<><button className="btn" onClick={() => setAllergyFor(null)}>Not yet</button><button className="btn btn-primary" disabled={!checked} onClick={() => bump(allergyTicket)}>Bump · Ready</button></>}>
          <div className="notice bad"><Icon name="alert" size={18} /><span>Check every dish on this ticket was made without <b>{allergyTicket.allergy.replace(/^NO /, '').toLowerCase()}</b>, in clean pans, and is labelled on the bag.</span></div>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontWeight: 600, cursor: 'pointer' }}><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} style={{ width: 22, height: 22, accentColor: 'var(--green)' }} />I, {staff.name}, checked this order</label>
        </Modal>
      )}

      {soldOutOpen && (
        <Modal title="Mark dishes sold out" sub="The POS and the customer app stop selling them right away" onClose={() => setSoldOutOpen(false)}>
          {MENU.map(m => {
            const out = board.soldOut.includes(m.id);
            return (
              <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '4px 0', borderBottom: '1px solid var(--cream-2)' }}>
                <span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>{m.name}</b><span className="tiny muted">{m.station}</span></span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className={'tag ' + (out ? 'bad' : 'good')}>{out ? 'Sold out' : 'Available'}</span><Switch label={`${m.name} available`} on={!out} onChange={v => update(b => ({ ...b, soldOut: v ? b.soldOut.filter(x => x !== m.id) : [...b.soldOut, m.id] }))} /></span>
              </div>
            );
          })}
        </Modal>
      )}
    </div>
  );
}
