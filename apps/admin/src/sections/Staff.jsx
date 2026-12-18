import React, { useState } from 'react';
import { Modal, Field, Icon, useToast } from '@foodhub/ui';
import { ROLE_SCREENS, pinProblem } from '@foodhub/data';
import { useAdmin, can } from '../store.jsx';
import { useQuery, SearchNote, Locked } from './shared.jsx';

const SHIFTS = [['Morning 7–3', [5, 5, 5, 5, 6, 3]], ['Lunch rush 11–3', ['+3', '+3', '+3', '+3', '+4', '+1']], ['Evening 2–10', [4, 4, 4, 4, 4, 2]], ['Runners', [2, 2, 2, 2, 3, 1]]];
const PERMS = [['Edit menu & prices', 'Yes', 'No', 'No', 'No'], ['Refunds and voids', 'Yes', 'With PIN', 'No', 'Approves'], ['Mark item sold out', 'Yes', 'Yes', 'Yes', 'Yes'], ['See reports', 'Yes', 'Own shift', 'No', 'Own shift'], ['Screens', 'All', 'POS', 'Kitchen', 'All staff']];
const TINTS = ['#FDBA4D', '#8FD3A8', '#F4C08A', '#CFE5D7', '#E6E1F7', '#FDE7BF'];

function StaffForm({ person, onClose }) {
  const { staff, setStaff, log } = useAdmin();
  const toast = useToast();
  const isNew = !person;
  const [f, setF] = useState(person ? { name: person.name, role: person.role, where: person.where, phone: person.phone || '', pin: '' } : { name: '', role: 'Cook', where: '', phone: '', pin: '' });
  const [tried, setTried] = useState(false);
  const others = staff.filter(s => s !== person && s.active).map(s => s.pin);
  const err = {
    name: f.name.trim().length < 2 ? 'Enter a name' : staff.some(s => s !== person && s.name.toLowerCase() === f.name.trim().toLowerCase()) ? 'Someone has this name. Add a surname initial.' : '',
    phone: f.phone && !/^[6-9]\d{9}$/.test(f.phone) ? '10-digit mobile' : '',
    pin: isNew || f.pin ? pinProblem(f.pin, others) : ''
  };
  function save() {
    setTried(true);
    if (Object.values(err).some(Boolean)) return;
    const name = f.name.trim();
    if (isNew) {
      setStaff(s => [...s, { ini: name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), name, role: f.role, where: f.where.trim() || '—', phone: f.phone, tint: TINTS[s.length % TINTS.length], pin: f.pin, active: true, onDuty: false }]);
      log(`Added staff ${name} (${f.role})`); toast(`${name} added. Share the PIN with them in person.`);
    } else {
      setStaff(s => s.map(x => x === person ? { ...x, name, role: f.role, where: f.where.trim() || '—', phone: f.phone, ...(f.pin ? { pin: f.pin } : {}) } : x));
      log(`Updated ${name}${f.pin ? ' and reset their PIN' : ''}`); toast(`${name} saved`);
    }
    onClose();
  }
  const e = k => (tried ? err[k] : '');
  return (
    <Modal title={isNew ? 'Add staff' : `Edit ${person.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>{isNew ? 'Add' : 'Save'}</button></>}>
      <Field label="Name" error={e('name')}><input className="input" autoFocus value={f.name} onChange={x => setF(v => ({ ...v, name: x.target.value }))} /></Field>
      <div style={{ display: 'flex', gap: 10 }}>
        <Field label="Role" style={{ flex: 1 }} hint={`Opens: ${(ROLE_SCREENS[f.role] || []).filter(x => x !== 'display').join(', ')}`}><select className="input" value={f.role} onChange={x => setF(v => ({ ...v, role: x.target.value }))}>{Object.keys(ROLE_SCREENS).map(r => <option key={r}>{r}</option>)}</select></Field>
        <Field label="Station / area" style={{ flex: 1 }}><input className="input" value={f.where} onChange={x => setF(v => ({ ...v, where: x.target.value }))} placeholder="e.g. Dosa station" /></Field>
      </div>
      <Field label="Mobile (optional)" error={e('phone')}><input className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={x => setF(v => ({ ...v, phone: x.target.value.replace(/\D/g, '') }))} /></Field>
      <Field label={isNew ? '4-digit PIN' : 'New PIN (leave empty to keep)'} error={e('pin')} hint="No 1234, 0000 or repeated digits. Every PIN must be different.">
        <input className="input" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={f.pin} onChange={x => setF(v => ({ ...v, pin: x.target.value.replace(/\D/g, '') }))} />
      </Field>
    </Modal>
  );
}

export default function Staff() {
  const toast = useToast();
  const q = useQuery();
  const { staff, setStaff, user, log } = useAdmin();
  const [edit, setEdit] = useState(undefined);
  const [showInactive, setShowInactive] = useState(false);
  const manage = can(user, 'manageStaff'), duty = can(user, 'toggleDuty');
  const list = staff.filter(p => (showInactive || p.active) && (!q || p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q)));

  function deactivate(p) {
    if (p.role === 'Shift manager' && staff.filter(s => s.active && s.role === 'Shift manager').length === 1) { toast('Keep at least one active shift manager, or voids cannot be approved', 'bad'); return; }
    if (!window.confirm(`Deactivate ${p.name}? Their PIN stops working right away.`)) return;
    setStaff(s => s.map(x => x === p ? { ...x, active: false, onDuty: false } : x));
    log(`Deactivated ${p.name}`); toast(`${p.name} deactivated`);
  }

  return (
    <>
      <SearchNote q={q} count={list.length} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
        {list.map(p => (
          <div key={p.name} className="card" style={{ display: 'flex', gap: 12, alignItems: 'center', opacity: p.active ? 1 : .5 }}>
            <span style={{ width: 48, height: 48, borderRadius: 24, background: p.tint, display: 'flex', alignItems: 'center', justifyContent: 'center', font: '800 17px var(--display)', flex: 'none' }}>{p.ini}</span>
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}><b style={{ fontSize: 15 }}>{p.name}</b><span className="tiny muted">{p.role} · {p.where}</span>
              {manage && p.active && <span style={{ display: 'flex', gap: 10, marginTop: 4 }}><button className="tiny" style={{ border: 0, background: 'none', padding: 0, color: 'var(--green)', fontWeight: 600 }} onClick={() => setEdit(p)}>Edit / reset PIN</button><button className="tiny" style={{ border: 0, background: 'none', padding: 0, color: 'var(--nonveg)', fontWeight: 600 }} onClick={() => deactivate(p)}>Deactivate</button></span>}
              {manage && !p.active && <button className="tiny" style={{ border: 0, background: 'none', padding: 0, color: 'var(--green)', fontWeight: 600, textAlign: 'left' }} onClick={() => { setStaff(s => s.map(x => x === p ? { ...x, active: true } : x)); log(`Reactivated ${p.name}`); }}>Reactivate</button>}
            </span>
            {p.active && <button onClick={() => { if (!duty) return; setStaff(s => s.map(x => x === p ? { ...x, onDuty: !x.onDuty } : x)); }} className={'tag ' + (p.onDuty ? 'good' : 'plain')} style={{ border: 0, height: 32, cursor: duty ? 'pointer' : 'default' }}>{p.onDuty ? 'On duty' : 'Off duty'}</button>}
          </div>
        ))}
      </div>
      <label className="small muted" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} />Show deactivated staff</label>
      <div className="row">
        <section className="card" style={{ flex: '2 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h2 className="h2">This week's shifts</h2>{manage ? <button className="btn btn-primary" onClick={() => setEdit(null)}>+ Add staff</button> : <Locked text="Only the admin adds staff and PINs" />}</div>
          <div className="scroll-x"><table className="table">
            <thead><tr><th scope="col">Shift</th>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <th key={d} scope="col">{d}</th>)}</tr></thead>
            <tbody>{SHIFTS.map(([s, v]) => <tr key={s}><th scope="row">{s}</th>{v.map((n, i) => <td key={i}>{n}</td>)}</tr>)}</tbody>
          </table></div>
        </section>
        <section className="card" style={{ flex: '1 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">What each role can do</h2>
          <div className="scroll-x"><table className="table" style={{ fontSize: 13 }}>
            <thead><tr><th scope="col">Permission</th>{['Admin', 'Cashier', 'Kitchen', 'Manager'].map(r => <th key={r} scope="col" style={{ textAlign: 'center' }}>{r}</th>)}</tr></thead>
            <tbody>{PERMS.map(([p, ...v]) => <tr key={p}><th scope="row">{p}</th>{v.map((x, i) => <td key={i} style={{ textAlign: 'center', color: x === 'Yes' ? 'var(--veg)' : x === 'No' ? 'var(--muted)' : 'var(--ink)', fontWeight: x === 'Yes' ? 700 : 400 }}>{x}</td>)}</tr>)}</tbody>
          </table></div>
          <span className="tiny muted" style={{ display: 'flex', gap: 6 }}><Icon name="shield" size={14} />PINs are never shown here. Reset a PIN if someone forgets it.</span>
        </section>
      </div>
      {edit !== undefined && <StaffForm person={edit} onClose={() => setEdit(undefined)} />}
    </>
  );
}
