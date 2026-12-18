import React, { useState } from 'react';
import { Icon, Stepper, rupees, Field, useToast } from '@foodhub/ui';
import { CATERING_PACKAGES, MEETING_ROOMS, CATERING_RULES, todayKey } from '@foodhub/data';
import { api } from '@foodhub/api';
import { useStore } from '../store.jsx';
import { TopBar, LoginGate } from '../components.jsx';

const { minPeople, maxPeople, leadHours, approvalAbove } = CATERING_RULES;
const OPEN = 8 * 60, CLOSE = 21 * 60;

export default function Meeting() {
  const toast = useToast();
  const { user, company, catering, setCatering } = useStore();
  const [room, setRoom] = useState(MEETING_ROOMS[1]);
  const [date, setDate] = useState(() => todayKey(new Date(Date.now() + 864e5)));
  const [time, setTime] = useState('16:00');
  const [people, setPeople] = useState(12);
  const [pkg, setPkg] = useState('tea');
  const [nonveg, setNonveg] = useState(0);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  if (!user) return <LoginGate title="Meeting food" text="Meeting food is billed to your company, so we need to know who is booking." />;
  if (!company) return <LoginGate title="Meeting food" need="company" text="Meeting food goes on your company's monthly invoice. Link and verify your work e-mail in Profile first." />;

  const p = CATERING_PACKAGES.find(x => x.id === pkg);
  const total = p.per * people;
  const needsApproval = total > approvalAbove;
  const when = new Date(`${date}T${time}`);
  const startMins = when.getHours() * 60 + when.getMinutes();
  const errors = {
    date: !date || isNaN(when) ? 'Pick a date' : date < todayKey() ? 'That date has passed' : when.getDay() === 0 ? 'The cafeteria is closed on Sundays' : '',
    time: isNaN(when) ? '' : startMins < OPEN || startMins > CLOSE ? 'Catering runs between 8:00 AM and 9:00 PM' : when.getTime() - Date.now() < leadHours * 3600e3 ? `Book at least ${leadHours} hours ahead so the kitchen can plan` : '',
    people: people < minPeople ? `At least ${minPeople} people` : people > maxPeople ? `For more than ${maxPeople}, call the cafeteria` : ''
  };
  const bad = Object.values(errors).some(Boolean);
  const clash = catering.find(c => c.room === room && c.date === date && c.time === time && c.status !== 'Declined');

  async function send() {
    setTried(true);
    if (bad) { toast('Fix the highlighted fields', 'bad'); return; }
    if (clash) { toast(`${room.split(' · ')[0]} already has food booked at that time (${clash.id})`, 'bad'); return; }
    setBusy(true);
    try {
      const res = await api.requestCatering({ room, date, time, people, package: pkg, pkgName: p.name, nonveg: pkg === 'lunch' ? nonveg : 0, note: note.trim(), total, company: company.id, by: user.name });
      const rec = { id: res.id, room, date, time, people, pkg: p.name, total, status: res.status, at: Date.now() };
      setCatering(c => [rec, ...c]);
      setSent(rec);
    } catch (e) { toast(e.message, 'bad'); }
    setBusy(false);
  }

  if (sent) {
    const ok = sent.status === 'Booked';
    return (
      <div className="screen">
        <TopBar title="Meeting food" back="/home" />
        <div className="pad" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, textAlign: 'center' }}>
          <div className="pop" style={{ width: 84, height: 84, borderRadius: 42, background: ok ? 'var(--veg)' : 'var(--saffron)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={ok ? 'check' : 'clock'} size={44} color={ok ? '#fff' : 'var(--ink)'} stroke={3} /></div>
          <h2 className="h1" style={{ fontSize: 24 }}>{ok ? 'Booked' : 'Sent for approval'}</h2>
          <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>{sent.pkg} for {sent.people} people in {sent.room.split(' · ')[0]}, {when.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} at {when.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}. {ok ? 'It will be set up 10 minutes before the meeting.' : `Orders above ${rupees(approvalAbove)} need ${company.name}'s approval. We will message you on WhatsApp when it is approved.`}</p>
          <span className="tag plain">Request {sent.id} · {rupees(sent.total)} billed to {company.name}</span>
          <button className="btn" onClick={() => { setSent(null); setTried(false); }}>Book another</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <TopBar title="Meeting food" />
      <div style={{ padding: '8px 16px 24px', display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Field label="Room"><select className="input" value={room} onChange={e => setRoom(e.target.value)}>{MEETING_ROOMS.map(r => <option key={r}>{r}</option>)}</select></Field>
          <div style={{ display: 'flex', gap: 10 }}>
            <Field label="Date" style={{ flex: 1 }} error={tried && errors.date}><input className={'input' + (tried && errors.date ? ' bad' : '')} type="date" min={todayKey()} value={date} onChange={e => setDate(e.target.value)} /></Field>
            <Field label="Start time" style={{ flex: 1 }} error={tried && errors.time}><input className={'input' + (tried && errors.time ? ' bad' : '')} type="time" min="08:00" max="21:00" step="900" value={time} onChange={e => setTime(e.target.value)} /></Field>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><span className="label">People{tried && errors.people && <span className="fh-err">{errors.people}</span>}</span><Stepper value={people} min={minPeople} onChange={v => { setPeople(Math.min(maxPeople, v)); setNonveg(n => Math.min(n, v)); }} /></div>
          {pkg === 'lunch'
            ? <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><span className="label">Of them, non-veg<span className="tiny muted" style={{ fontWeight: 400 }}>Get chicken biryani instead of thali</span></span><Stepper value={Math.min(nonveg, people)} onChange={v => setNonveg(Math.min(v, people))} /></div>
            : <span className="tiny muted">This package is all vegetarian.</span>}
        </div>
        <h2 className="h2">Choose a package</h2>
        {CATERING_PACKAGES.map(x => (
          <button key={x.id} onClick={() => setPkg(x.id)} aria-pressed={x.id === pkg} className="lift"
            style={{ textAlign: 'left', background: '#fff', border: `1.5px solid ${x.id === pkg ? 'var(--saffron-line)' : 'var(--line)'}`, boxShadow: x.id === pkg ? 'inset 0 0 0 2px var(--saffron)' : 'none', borderRadius: 18, padding: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}><b style={{ font: '700 16px var(--display)' }}>{x.name}</b><span className="tiny muted">{x.desc}</span></span>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}><b>{rupees(x.per)}</b><span className="tiny muted">per person</span></span>
          </button>
        ))}
        <Field label="Notes for the cafeteria"><input className="input" maxLength={160} value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. 2 Jain meals, serve by 3:50" /></Field>
        <div className="notice warn"><Icon name="building" size={16} /><span>{needsApproval ? `Orders above ${rupees(approvalAbove)} go to ${company.name} for approval first. Then it is billed on the monthly invoice.` : `Billed to ${company.name} on the monthly invoice.`} Free cancellation up to {leadHours} hours before.</span></div>

        {catering.length > 0 && (
          <>
            <h2 className="h2">Your bookings</h2>
            {catering.slice(0, 5).map(c => (
              <div key={c.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14 }}>
                <Icon name="calendar" color="var(--green)" />
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontSize: 14 }}>{c.pkg} · {c.people} people</b><span className="tiny muted">{c.room.split(' · ')[0]} · {new Date(`${c.date}T${c.time}`).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {c.id}</span></span>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}><span className={'tag ' + (c.status === 'Booked' ? 'good' : c.status === 'Declined' ? 'bad' : 'warn')}>{c.status === 'Booked' ? 'Booked' : c.status === 'Declined' ? 'Declined' : 'Waiting for HR'}</span>{c.reason && <span className="tiny muted" style={{ maxWidth: 160, textAlign: 'right' }}>{c.reason}</span>}</span>
              </div>
            ))}
          </>
        )}
      </div>
      <div className="footer-bar">
        <span style={{ display: 'flex', flexDirection: 'column' }}><span className="tiny muted">{people} × {rupees(p.per)}</span><b style={{ font: '800 20px var(--display)' }}>{rupees(total)}</b></span>
        <button className="btn btn-primary" style={{ flex: 1, height: 56, borderRadius: 28, fontSize: 16 }} disabled={busy} onClick={send}>{busy ? 'Sending…' : needsApproval ? 'Send for approval' : 'Book now'}</button>
      </div>
    </div>
  );
}
