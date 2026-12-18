import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Icon, Modal, CodeBoxes, Keypad, usePersisted } from '@foodhub/ui';
import { canOpenScreen } from '@foodhub/data';
import { api } from '@foodhub/api';

const KEY = 'foodhub.staff.session';
// Shifts end by themselves after 12 hours so a tablet left signed in does not stay open overnight.
const MAX_SHIFT = 12 * 3600e3;

export function readSession() {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Date.now() - s.since < MAX_SHIFT) return s; } catch { /* corrupt */ }
  return null;
}
export const startSession = (screen, staff) => localStorage.setItem(KEY, JSON.stringify({ screen, staff, since: Date.now() }));
export const endSession = () => localStorage.removeItem(KEY);

export function useDevice() { return usePersisted('foodhub.staff.device', null); }

// Route guard: the screen opens only for a signed-in staff member whose role allows it.
export function Guard({ screen, children }) {
  const s = readSession();
  if (!s || s.screen !== screen || !canOpenScreen({ role: s.staff.role }, screen)) return <Navigate to={'/?screen=' + screen} replace />;
  return children(s.staff);
}

export function StaffBadge({ staff, dark = true }) {
  const nav = useNavigate();
  const [ask, setAsk] = useState(false);
  return (
    <>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 34, height: 34, borderRadius: 17, background: 'var(--saffron)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '800 13px var(--display)', flex: 'none' }}>{staff.ini}</span>
        <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}><b style={{ fontSize: 13 }}>{staff.name}</b><span style={{ fontSize: 11, color: dark ? 'var(--on-dark-2)' : 'var(--muted)' }}>{staff.role}</span></span>
        <button onClick={() => setAsk(true)} aria-label="End shift" title="End shift" style={{ width: 34, height: 34, borderRadius: 17, border: `1px solid ${dark ? 'rgba(244,241,232,.25)' : 'var(--line-2)'}`, background: 'none', color: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="logout" size={16} /></button>
      </span>
      {ask && (
        <Modal title="End your shift?" sub={`${staff.name} will be signed out of this device.`} onClose={() => setAsk(false)}
          footer={<><button className="btn" onClick={() => setAsk(false)}>Stay signed in</button><button className="btn btn-primary" onClick={() => { endSession(); nav('/'); }}>End shift</button></>}>
          <span className="small muted">The next person signs in with their own PIN. Open tickets stay on the board.</span>
        </Modal>
      )}
    </>
  );
}

// Asks for a shift manager PIN before a void, refund or override. Managers are not asked again.
export function ManagerPin({ title, sub, staff, onOk, onClose }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  React.useEffect(() => { if (staff?.manager) onOk(staff.name); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (staff?.manager) return null;
  async function key(k) {
    if (busy) return;
    if (k === 'del') { setPin(p => p.slice(0, -1)); setErr(''); return; }
    if (k === 'clr') { setPin(''); setErr(''); return; }
    const next = (pin + k).slice(0, 4); setPin(next);
    if (next.length < 4) return;
    setBusy(true);
    try { const r = await api.managerCheck(next); onOk(r.name); } catch (e) { setErr(e.message); setPin(''); }
    setBusy(false);
  }
  return (
    <Modal title={title} sub={sub || 'A shift manager must enter their PIN'} onClose={onClose} width={380}>
      <div className={err ? 'shake' : ''}><CodeBoxes value={pin} error={!!err} /></div>
      <span style={{ textAlign: 'center', fontSize: 13, color: err ? 'var(--nonveg)' : 'var(--muted)' }}>{err || (api.isMock ? 'Demo manager PIN: 9999' : ' ')}</span>
      <Keypad onKey={key} />
    </Modal>
  );
}
