import React, { useState } from 'react';
import { Icon, Keypad, CodeBoxes, Modal, useToast } from '@foodhub/ui';
import { floorRunSlots, fmtMins } from '@foodhub/data';
import { api } from '@foodhub/api';
import { useBoard, setStatus, isDesk } from '../lib/board.js';
import { StaffBadge } from '../lib/session.jsx';

const MAX_TRIES = 3;
const floorOf = t => t.desk?.floor || (t.type.includes('F3') ? 'Floor 3' : t.type.includes('Ground') ? 'Ground' : 'Floor 2');
const whereOf = t => t.desk?.where || t.type.replace(/^Desk · /, '');
const STATUS = { new: ['Just ordered', 'plain'], cooking: ['In kitchen', 'plain'], cancelled: ['Cancelled', 'bad'], ready: ['Ready to pick', 'warn'], out: ['In your bag', 'info'], delivered: ['Delivered', 'good'], shelf: ['On drop shelf', 'good'] };

export default function Runner({ staff }) {
  const toast = useToast();
  const [board, update] = useBoard();
  const [onDuty, setOnDuty] = useState(true);
  const [sheet, setSheet] = useState(null);
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState('');
  const [tries, setTries] = useState({});
  const [shelfFor, setShelfFor] = useState(null);
  const [photo, setPhoto] = useState(null);

  const orders = board.tickets.filter(t => isDesk(t) && t.status !== 'cancelled');
  const cur = orders.find(o => o.no === sheet);
  const doneCount = orders.filter(o => ['delivered', 'shelf'].includes(o.status)).length;
  const inBag = orders.filter(o => o.status === 'out');
  const floors = ['Ground', 'Floor 2', 'Floor 3'].filter(f => orders.some(o => floorOf(o) === f));
  const runs = floorRunSlots(new Date(), 2);

  function pickToggle(o) {
    if (!onDuty) { toast('You are on break. Go back on duty first.', 'bad'); return; }
    if (o.status === 'cooking' || o.status === 'new') { toast(`#${o.no} is still in the kitchen. Wait for it to be bumped.`, 'bad'); return; }
    if (o.status === 'cancelled') { toast(`#${o.no} was cancelled`, 'bad'); return; }
    if (o.status === 'ready') { update(setStatus(o.no, 'out', { picked: true, runner: staff.name })); return; }
    if (o.status === 'out') update(setStatus(o.no, 'ready', { picked: false, runner: null }));
  }

  function open(o) {
    if (o.status !== 'out') { toast(o.status === 'cooking' ? 'Still in the kitchen' : 'Tick the bag as picked first', 'bad'); return; }
    setSheet(o.no); setCode(''); setWrong('');
  }

  function key(k) {
    if (!cur || (tries[cur.no] || 0) >= MAX_TRIES) return;
    if (k === 'del') { setCode(c => c.slice(0, -1)); setWrong(''); return; }
    if (k === 'clr') { setCode(''); setWrong(''); return; }
    const next = (code + k).slice(0, 4);
    if (next.length < 4) { setCode(next); setWrong(''); return; }
    if (next === cur.code) {
      setCode(next);
      update(setStatus(cur.no, 'delivered', { deliveredAt: Date.now(), runner: staff.name }));
      api.order(cur.no).catch(() => {});
    } else {
      const n = (tries[cur.no] || 0) + 1;
      setTries(t => ({ ...t, [cur.no]: n })); setCode('');
      setWrong(n >= MAX_TRIES ? 'Too many wrong codes. Leave the bag at the drop shelf or call the customer.' : `Code does not match. ${MAX_TRIES - n} ${MAX_TRIES - n === 1 ? 'try' : 'tries'} left.`);
    }
  }

  function leaveAtShelf() {
    const o = orders.find(x => x.no === shelfFor);
    update(setStatus(o.no, 'shelf', { deliveredAt: Date.now(), runner: staff.name, shelfPhoto: photo?.name || 'photo.jpg' }));
    toast(`#${o.no} left on the ${floorOf(o)} drop shelf. Customer notified.`);
    setShelfFor(null); setSheet(null); setPhoto(null);
  }

  return (
    <div className="runner-root" style={{ maxWidth: 480, margin: '0 auto', minHeight: '100dvh', background: 'var(--cream)', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <header className="runner-head" style={{ background: 'var(--green)', color: 'var(--on-dark)', padding: '20px 20px 22px', borderRadius: '0 0 28px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="runner-head-top" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span style={{ display: 'flex', flexDirection: 'column' }}><span className="small" style={{ color: 'var(--on-dark-2)' }}>Hi {staff.name}</span><b style={{ font: '800 24px var(--display)' }}>Floor run {runs[0] ? fmtMins(runs[0].at).replace(/ (AM|PM)/, '') : '—'}</b></span>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button onClick={() => { if (onDuty && inBag.length) { toast(`Deliver the ${inBag.length} bag(s) you are carrying first`, 'bad'); return; } setOnDuty(o => !o); }} style={{ height: 40, padding: '0 14px', borderRadius: 20, border: 0, background: onDuty ? 'var(--good-bg)' : 'rgba(244,241,232,.15)', color: onDuty ? 'var(--good-fg)' : 'var(--on-dark)', fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 8, height: 8, borderRadius: 4, background: onDuty ? 'var(--veg)' : 'var(--on-dark-2)' }} />{onDuty ? 'On duty' : 'On break'}</button>
            <StaffBadge staff={staff} />
          </span>
        </div>
        <div className="runner-stats" style={{ display: 'flex', gap: 10 }}>
          {[['Delivered', `${doneCount} / ${orders.length}`], ['Bags picked', inBag.length]].map(([l, v]) => <div key={l} style={{ flex: 1, background: 'rgba(244,241,232,.1)', borderRadius: 14, padding: '10px 12px' }}><div style={{ fontSize: 11, color: 'var(--on-dark-2)' }}>{l}</div><div style={{ font: '800 22px var(--display)' }}>{v}</div></div>)}
          <div style={{ flex: 1, background: 'var(--saffron)', color: 'var(--ink)', borderRadius: 14, padding: '10px 12px' }}><div style={{ fontSize: 11, color: '#5C3A00' }}>Next run</div><div style={{ font: '800 22px var(--display)' }}>{runs[1] ? fmtMins(runs[1].at).replace(/ (AM|PM)/, '') : '—'}</div></div>
        </div>
        <div style={{ height: 8, borderRadius: 4, background: 'rgba(244,241,232,.15)', overflow: 'hidden' }}><div style={{ height: 8, width: (orders.length ? Math.round(doneCount / orders.length * 100) : 0) + '%', background: 'var(--mint)', transition: 'width .5s' }} /></div>
      </header>
      <main className="runner-main" style={{ flex: 1, padding: '16px 16px 24px', display: 'flex', flexDirection: 'column', gap: 14, opacity: onDuty ? 1 : .6 }}>
        {floors.map(f => {
          const list = orders.filter(o => floorOf(o) === f);
          return (
            <section key={f} className="runner-floor" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '0 4px' }}><h2 className="h2">{f}</h2><span className="tiny muted">{list.length} {list.length === 1 ? 'order' : 'orders'}</span></div>
              {list.map(o => {
                const d = ['delivered', 'shelf'].includes(o.status), pk = o.status === 'out', [label, tone] = STATUS[o.status] || ['', 'plain'];
                return (
                  <div key={o.no} className="card" style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, opacity: d ? .6 : 1, borderColor: pk ? 'var(--green)' : 'var(--line)', borderRadius: 18 }}>
                    <button onClick={() => pickToggle(o)} disabled={d} aria-label={`Bag for ${o.no} picked`} aria-pressed={pk || d} style={{ width: 28, height: 28, borderRadius: 8, border: `2px solid ${o.status === 'cooking' ? 'var(--line-2)' : 'var(--green)'}`, background: pk || d ? 'var(--green)' : '#fff', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{(pk || d) && <Icon name="check" size={16} color="var(--saffron)" stroke={3} />}</button>
                    <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}><b style={{ fontSize: 15 }}>{whereOf(o)}</b><span className="tiny muted">#{o.no} · {o.desk?.name || 'Guest'} · {o.items.reduce((s, i) => s + i[1], 0)} items</span></span>
                    {pk ? <button className="btn btn-primary" style={{ height: 40, color: 'var(--saffron)' }} onClick={() => open(o)}>Deliver</button> : <span className={'tag ' + tone}>{label}</span>}
                  </div>
                );
              })}
            </section>
          );
        })}
        <div className="runner-tip" style={{ background: 'var(--saffron-soft)', borderRadius: 16, padding: '12px 14px', fontSize: 13, color: '#4A3300', lineHeight: 1.45 }}>Customer not at desk? Tap Deliver, then “Not at desk” to leave the bag at the floor's drop shelf with a photo. The app tells them where it is.</div>
      </main>

      {cur && !shelfFor && (
        <div className="runner-sheet-wrap" style={{ position: 'fixed', inset: 0, background: 'rgba(15,59,44,.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 30 }} onClick={e => { if (e.target === e.currentTarget) setSheet(null); }}>
          <div className="sheet" role="dialog" aria-label="Delivery code" style={{ width: '100%', maxWidth: 480, background: 'var(--cream)', borderRadius: '28px 28px 0 0', padding: '22px 20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ font: '800 20px var(--display)' }}>Delivery code</b><span className="small muted">#{cur.no} · {whereOf(cur)} · ask the customer</span></span><button aria-label="Close" onClick={() => setSheet(null)} style={{ width: 40, height: 40, borderRadius: 20, border: 0, background: 'var(--cream-3)', fontSize: 18 }}>×</button></div>
            {['delivered', 'shelf'].includes(cur.status) ? (
              <div className="pop" style={{ height: 236, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
                <div style={{ width: 84, height: 84, borderRadius: 42, background: 'var(--veg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={44} color="#fff" stroke={3} /></div>
                <b style={{ font: '800 20px var(--display)' }}>Delivered</b>
                <button className="btn btn-primary" onClick={() => setSheet(null)}>Next order</button>
              </div>
            ) : (
              <>
                <div className={wrong ? 'shake' : ''}><CodeBoxes value={code} error={!!wrong} /></div>
                <span style={{ textAlign: 'center', fontSize: 12, color: wrong ? 'var(--nonveg)' : 'var(--muted)' }}>{wrong || (api.isMock ? `Demo code for #${cur.no}: ${cur.code}` : 'The customer sees it in their app')}</span>
                <div style={{ opacity: (tries[cur.no] || 0) >= MAX_TRIES ? .35 : 1, pointerEvents: (tries[cur.no] || 0) >= MAX_TRIES ? 'none' : 'auto' }}><Keypad onKey={key} /></div>
                <button className="btn" onClick={() => setShelfFor(cur.no)}><Icon name="camera" size={16} />Not at desk · leave at drop shelf</button>
              </>
            )}
          </div>
        </div>
      )}

      {shelfFor && (
        <Modal title="Leave at the drop shelf" sub={`#${shelfFor} · ${floorOf(orders.find(o => o.no === shelfFor))}`} onClose={() => setShelfFor(null)}
          footer={<><button className="btn" onClick={() => setShelfFor(null)}>Back</button><button className="btn btn-primary" disabled={!photo} onClick={leaveAtShelf}>Confirm drop</button></>}>
          <span className="small muted">Put the bag on the shelf, then take a photo of it there. The customer gets the photo with the shelf location.</span>
          <label className="btn btn-block" style={{ cursor: 'pointer', height: 56 }}><Icon name="camera" size={20} />{photo ? `Photo added · ${photo.name.slice(0, 20)}` : 'Take photo'}<input type="file" accept="image/*" capture="environment" hidden onChange={e => setPhoto(e.target.files[0] || null)} /></label>
          {!photo && <span className="tiny muted" style={{ textAlign: 'center' }}>A photo is required, so there is proof of where the bag was left.</span>}
        </Modal>
      )}
    </div>
  );
}
