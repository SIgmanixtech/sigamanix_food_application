import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Switch, Field, Icon, QrArt, Modal, ByCompany, useToast } from '@foodhub/ui';
import { GSTIN_RE, FSSAI_RE, TABLES, MEETING_ROOMS, fmtMins } from '@foodhub/data';
import { useAdmin } from '../store.jsx';
import { Chips } from './shared.jsx';

const TOGGLES = [['desk', 'Desk delivery', 'Floor runs to desks and cabins'], ['express', 'Express delivery', '+₹20, delivered in about 10 min'], ['preorder', 'Lunch pre-orders', 'Order before 11 AM, skip the queue'], ['guest', 'Guest ordering', 'Visitors can order without an account'], ['whatsapp', 'WhatsApp updates', 'Order status and receipts'], ['sms', 'SMS fallback', 'When WhatsApp is not available']];
const QR = {
  Tables: TABLES.map(t => [t.id, `${t.label} · Cafeteria`]),
  Desks: Array.from({ length: 24 }, (_, i) => [`desk-${i + 1}`, `Desk ${i + 1} · Floor 2 · Tower A`]),
  'Meeting rooms': MEETING_ROOMS.map((r, i) => ['room-' + (i + 1), r])
};
const toHHMM = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const fromHHMM = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const ROLE_LABEL = { admin: 'Cafeteria admin', manager: 'Cafeteria manager', company: 'Company HR / finance' };

export default function Settings() {
  const toast = useToast();
  const { settings, setSettings, admins, setAdmins, companies, user, log, audit, reset } = useAdmin();
  const [draft, setDraft] = useState(settings);
  const [tried, setTried] = useState(false);
  const [qr, setQr] = useState('Desks');
  const [adding, setAdding] = useState(false);
  const [na, setNa] = useState({ email: '', name: '', role: 'manager', company: companies[0].id });
  const [showAudit, setShowAudit] = useState(false);

  const hoursErr = draft.hours.map((h, i) => h.from >= h.to ? 'Ends before it starts' : i > 0 && h.from < draft.hours[i - 1].to ? `Overlaps ${draft.hours[i - 1].id}` : '');
  const err = {
    name: draft.name.trim().length < 3 ? 'Enter the cafeteria name' : '',
    gstin: draft.gstin && !GSTIN_RE.test(draft.gstin) ? '15 characters, like 36ABCDE1234F1Z5' : '',
    fssai: draft.fssai && !FSSAI_RE.test(draft.fssai) ? 'FSSAI licence numbers are 14 digits' : '',
    max: !(+draft.maxPer15 >= 5 && +draft.maxPer15 <= 200) ? '5 to 200' : ''
  };
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const set = (k, v) => setDraft(d => ({ ...d, [k]: v }));

  function save() {
    setTried(true);
    if (Object.values(err).some(Boolean) || hoursErr.some(Boolean)) { toast('Fix the highlighted fields', 'bad'); return; }
    if (!draft.gstin) toast('Saved. Add the GSTIN before you issue tax invoices.', 'info'); else toast('Settings saved');
    setSettings({ ...draft, name: draft.name.trim(), maxPer15: +draft.maxPer15 });
    log('Updated cafeteria settings');
  }

  function addAdmin() {
    const em = na.email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { toast('Enter a valid e-mail', 'bad'); return; }
    if (admins.some(a => a.email === em)) { toast('Already has access', 'bad'); return; }
    if (na.role === 'company') { const c = companies.find(x => x.id === na.company); if (!em.endsWith('@' + c.domain)) { toast(`Company users must have an @${c.domain} e-mail`, 'bad'); return; } }
    if (na.name.trim().length < 2) { toast('Enter their name', 'bad'); return; }
    setAdmins(a => [...a, { email: em, name: na.name.trim(), role: na.role, company: na.role === 'company' ? na.company : undefined, title: na.role === 'company' ? `HR · ${companies.find(x => x.id === na.company).name}` : ROLE_LABEL[na.role] }]);
    log(`Gave ${em} ${ROLE_LABEL[na.role]} access`); toast(`${em} can now sign in`); setAdding(false);
  }
  function removeAdmin(a) {
    if (a.email === user.email) { toast('You cannot remove your own access', 'bad'); return; }
    if (a.role === 'admin' && admins.filter(x => x.role === 'admin').length === 1) { toast('Keep at least one cafeteria admin', 'bad'); return; }
    if (!window.confirm(`Remove access for ${a.email}?`)) return;
    setAdmins(x => x.filter(y => y !== a)); log(`Removed access for ${a.email}`);
  }
  function printQr() {
    document.body.classList.add('printing-qr');
    window.print();
    setTimeout(() => document.body.classList.remove('printing-qr'), 500);
  }

  return (
    <>
      <div className="row">
        <section className="card" style={{ flex: '1 1 360px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="h2">Cafeteria profile</h2>
          <Field label="Cafeteria name" error={tried && err.name}><input className="input" value={draft.name} onChange={e => set('name', e.target.value)} /></Field>
          <div style={{ display: 'flex', gap: 10 }}>
            <Field label="GSTIN" style={{ flex: 1 }} error={err.gstin}><input className={'input' + (err.gstin ? ' bad' : '')} maxLength={15} value={draft.gstin} onChange={e => set('gstin', e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''))} placeholder="[GSTIN]" /></Field>
            <Field label="FSSAI licence no." style={{ flex: 1 }} error={err.fssai}><input className={'input' + (err.fssai ? ' bad' : '')} inputMode="numeric" maxLength={14} value={draft.fssai} onChange={e => set('fssai', e.target.value.replace(/\D/g, ''))} placeholder="[FSSAI number]" /></Field>
          </div>
          <div className="label">Opening hours
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 8, fontWeight: 400 }}>
              {draft.hours.map((h, i) => (
                <div key={h.id} style={{ background: 'var(--cream)', borderRadius: 12, padding: '10px 12px', fontSize: 14, display: 'flex', flexDirection: 'column', gap: 6, border: hoursErr[i] ? '1px solid var(--nonveg)' : '1px solid transparent' }}>
                  <b>{h.id}</b>
                  <span style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    <input type="time" step="900" aria-label={`${h.id} opens`} className="input" style={{ height: 34, padding: '0 6px', fontSize: 13 }} value={toHHMM(h.from)} onChange={e => set('hours', draft.hours.map((x, j) => j === i ? { ...x, from: fromHHMM(e.target.value) } : x))} />–
                    <input type="time" step="900" aria-label={`${h.id} closes`} className="input" style={{ height: 34, padding: '0 6px', fontSize: 13 }} value={toHHMM(h.to)} onChange={e => set('hours', draft.hours.map((x, j) => j === i ? { ...x, to: fromHHMM(e.target.value) } : x))} />
                  </span>
                  {hoursErr[i] ? <span className="fh-err">{hoursErr[i]}</span> : <span className="tiny muted">{fmtMins(h.from)} – {fmtMins(h.to)}</span>}
                </div>
              ))}
            </div>
          </div>
          <button className="btn btn-primary" disabled={!dirty} onClick={save}>{dirty ? 'Save profile' : 'Saved'}</button>
        </section>
        <section className="card" style={{ flex: '1 1 360px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">Ordering & delivery</h2>
          {TOGGLES.map(([k, l, s]) => {
            const blocked = k === 'express' && !draft.toggles.desk;
            return <div key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '4px 0', borderBottom: '1px solid var(--cream-2)', opacity: blocked ? .5 : 1 }}><span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>{l}</b><span className="tiny muted">{blocked ? 'Needs desk delivery on' : s}</span></span><Switch label={l} on={draft.toggles[k] && !blocked} onChange={v => { if (blocked) return; set('toggles', { ...draft.toggles, [k]: v, ...(k === 'desk' && !v ? { express: false } : {}) }); }} /></div>;
          })}
          {!draft.toggles.whatsapp && !draft.toggles.sms && <div className="notice warn"><Icon name="alert" size={16} /><span>With WhatsApp and SMS both off, customers get no ready or delivery alerts.</span></div>}
          <div style={{ display: 'flex', gap: 10 }}>
            <Field label="Floor run every" style={{ flex: 1 }}><select className="input" value={draft.runEvery} onChange={e => set('runEvery', +e.target.value)}>{[10, 15, 20, 30].map(n => <option key={n} value={n}>{n} minutes</option>)}</select></Field>
            <Field label="Max orders per 15 min" style={{ flex: 1 }} error={tried && err.max}><input className="input" inputMode="numeric" value={draft.maxPer15} onChange={e => set('maxPer15', e.target.value.replace(/\D/g, ''))} /></Field>
          </div>
          <span className="tiny muted">Above the max, new orders get the next free slot instead of overloading the kitchen.</span>
          {dirty && <button className="btn btn-primary" onClick={save}>Save changes</button>}
        </section>
        <section className="card" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">QR codes</h2>
          <span className="small muted" style={{ marginTop: -6 }}>Print stickers that open the menu with the place already filled in.</span>
          <Chips options={Object.keys(QR)} value={qr} onChange={setQr} />
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', background: 'var(--cream)', borderRadius: 14, padding: 12 }}>
            <QrArt text={'order.foodhub.in/q/' + QR[qr][0][0]} size={84} />
            <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><b style={{ font: '700 15px var(--display)' }}>{QR[qr][0][1]}</b><span className="tiny muted">{QR[qr].length} stickers · A4 sheets, 12 per page</span></span>
          </div>
          <button className="btn btn-primary" onClick={printQr}><Icon name="print" size={16} />Download printable sheet</button>
        </section>
      </div>

      <div className="row">
        <section className="card" style={{ flex: '2 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2 className="h2">Who can sign in here</h2><button className="btn btn-primary" onClick={() => { setNa({ email: '', name: '', role: 'manager', company: companies[0].id }); setAdding(true); }}>+ Give access</button></div>
          <div className="scroll-x"><table className="table">
            <thead><tr><th scope="col">E-mail</th><th scope="col">Name</th><th scope="col">Access</th><th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
            <tbody>{admins.map(a => <tr key={a.email}><th scope="row">{a.email}</th><td>{a.name}{a.email === user.email ? ' (you)' : ''}</td><td><span className={'tag ' + (a.role === 'admin' ? 'good' : a.role === 'manager' ? 'warn' : 'info')}>{a.title}</span></td><td><button className="btn" style={{ height: 32, fontSize: 12, border: 0, color: 'var(--nonveg)' }} disabled={a.email === user.email} onClick={() => removeAdmin(a)}>Remove</button></td></tr>)}</tbody>
          </table></div>
        </section>
        <section className="card" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="h2">Activity log</h2>
          {!audit.length && <span className="small muted">Changes made in the portal show up here.</span>}
          {audit.slice(0, showAudit ? 50 : 6).map((a, i) => <div key={i} style={{ fontSize: 13, display: 'flex', flexDirection: 'column' }}><span>{a.text}</span><span className="tiny muted">{a.who} · {new Date(a.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span></div>)}
          {audit.length > 6 && <button className="btn" style={{ height: 34 }} onClick={() => setShowAudit(s => !s)}>{showAudit ? 'Show less' : `Show all ${audit.length}`}</button>}
          <button className="btn" style={{ marginTop: 'auto', height: 34, fontSize: 12, color: 'var(--nonveg)' }} onClick={() => { if (window.confirm('Reset all demo data in this portal?')) reset(); }}>Reset demo data</button>
        </section>
      </div>

      {adding && (
        <Modal title="Give portal access" sub="They sign in with a one-time code sent to this e-mail" onClose={() => setAdding(false)} footer={<><button className="btn" onClick={() => setAdding(false)}>Cancel</button><button className="btn btn-primary" onClick={addAdmin}>Give access</button></>}>
          <Field label="Work e-mail"><input className="input" type="email" autoFocus value={na.email} onChange={e => setNa(v => ({ ...v, email: e.target.value }))} /></Field>
          <Field label="Name"><input className="input" value={na.name} onChange={e => setNa(v => ({ ...v, name: e.target.value }))} /></Field>
          <div className="label">Access<div className="seg">{['manager', 'admin', 'company'].map(r => <button key={r} className={na.role === r ? 'on' : ''} onClick={() => setNa(v => ({ ...v, role: r }))}>{ROLE_LABEL[r]}</button>)}</div></div>
          {na.role === 'company' && <Field label="Company" hint="They only see this company's employees, approvals and invoices"><select className="input" value={na.company} onChange={e => setNa(v => ({ ...v, company: e.target.value }))}>{companies.map(c => <option key={c.id} value={c.id}>{c.name} (@{c.domain})</option>)}</select></Field>}
          {na.role === 'admin' && <div className="notice warn"><Icon name="shield" size={16} /><span>Admins can change prices, staff PINs and refunds. Give this only to the cafeteria owner.</span></div>}
        </Modal>
      )}

      {/* Rendered straight into <body>: printing hides the whole page (.shell), and the sheet must not be inside it. */}
      {createPortal(<div className="qr-sheet" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, padding: 16 }}>
        {QR[qr].map(([id, label]) => (
          <div key={id} style={{ border: '1px dashed #999', borderRadius: 12, padding: '10px 14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, breakInside: 'avoid' }}>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}><b style={{ font: '800 17px/1.1 var(--display)', whiteSpace: 'nowrap' }}>Food<span style={{ color: 'var(--saffron-line)' }}>Hub</span></b><ByCompany height={15} /></span>
            <QrArt text={'order.foodhub.in/q/' + id} size={130} />
            <span style={{ fontSize: 12, textAlign: 'center' }}>{label}</span>
            <span style={{ fontSize: 10, color: '#666' }}>Scan to order to this spot</span>
          </div>
        ))}
      </div>, document.body)}
    </>
  );
}
