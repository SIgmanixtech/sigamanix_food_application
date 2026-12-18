import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon, Field, rupees, useToast } from '@foodhub/ui';
import { api } from '@foodhub/api';
import { useStore } from '../store.jsx';
import { TopBar } from '../components.jsx';

const ISSUES = ['Missing item', 'Wrong item', 'Late delivery', 'Food quality', 'Charged twice', 'Refund not received', 'Something else'];

export default function Help() {
  const [params] = useSearchParams();
  const toast = useToast();
  const { orders, tickets, setTickets, user } = useStore();
  const [orderId, setOrderId] = useState(params.get('order') || orders[0]?.id || '');
  const [issue, setIssue] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const order = orders.find(o => o.id === orderId);

  async function send() {
    if (!issue) { setError('Pick what went wrong'); return; }
    if (issue === 'Something else' && note.trim().length < 10) { setError('Tell us a little more (at least 10 letters)'); return; }
    if (tickets.some(t => t.orderId === orderId && t.issue === issue && t.status === 'Open')) { setError('You already raised this for this order. We are on it.'); return; }
    setBusy(true); setError('');
    try {
      const res = await api.raiseComplaint({ orderId, issue, note: note.trim(), photo: !!photo, cust: user ? user.name : 'Guest', phone: user ? user.phone : '' });
      setTickets(t => [{ id: res.ticket, orderId, issue, note: note.trim(), at: Date.now(), status: 'Open' }, ...t]);
      setIssue(''); setNote(''); setPhoto(null);
      toast(`Ticket ${res.ticket} raised. We reply on WhatsApp within 30 min.`);
    } catch (e) { setError(e.message); }
    setBusy(false);
  }

  return (
    <div className="screen">
      <TopBar title="Help and complaints" />
      <div style={{ padding: '8px 16px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <a href="tel:+910000000000" className="card lift" style={{ flex: 1, textDecoration: 'none', color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 10, padding: 14 }}><Icon name="phone" color="var(--green)" /><span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>Call the counter</b><span className="tiny muted">8 AM – 9:30 PM</span></span></a>
          <a href="https://wa.me/910000000000" target="_blank" rel="noreferrer" className="card lift" style={{ flex: 1, textDecoration: 'none', color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 10, padding: 14 }}><Icon name="mail" color="var(--green)" /><span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 14 }}>WhatsApp us</b><span className="tiny muted">Replies in 30 min</span></span></a>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <b style={{ font: '700 17px var(--display)' }}>Report a problem with an order</b>
          {orders.length ? (
            <Field label="Which order?">
              <select className="input" value={orderId} onChange={e => setOrderId(e.target.value)}>
                {orders.map(o => <option key={o.id} value={o.id}>#{o.id} · {rupees(o.total)} · {new Date(o.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</option>)}
              </select>
            </Field>
          ) : <div className="notice info"><Icon name="info" size={16} /><span>{user ? 'You have no orders on this phone yet. For anything else, call or WhatsApp us.' : 'Log in to see your orders here.'}</span></div>}
          {order && (
            <>
              <div className="label">What went wrong?
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{ISSUES.map(i => <button key={i} className={'chip' + (issue === i ? ' on' : '')} style={{ height: 36, fontSize: 13 }} onClick={() => { setIssue(i); setError(''); }}>{i}</button>)}</div>
              </div>
              <Field label="Details" hint="Optional for most issues"><textarea className="input" maxLength={400} value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Chutney was missing from the dosa" /></Field>
              <label className="btn" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}><Icon name="camera" size={16} />{photo ? photo.name.slice(0, 24) : 'Add a photo'}<input type="file" accept="image/*" capture="environment" hidden onChange={e => setPhoto(e.target.files[0] || null)} /></label>
              {error && <span className="fh-err">{error}</span>}
              <button className="btn btn-primary btn-block" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Raise a ticket'}</button>
            </>
          )}
        </div>

        {tickets.length > 0 && (
          <>
            <h2 className="h2">Your tickets</h2>
            {tickets.map(t => (
              <div key={t.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14 }}>
                <Icon name="ticket" color="var(--green)" />
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontSize: 14 }}>{t.issue} · #{t.orderId}</b><span className="tiny muted">{t.id} · {new Date(t.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  {t.reply && <span className="small" style={{ marginTop: 4, background: 'var(--cream)', borderRadius: 10, padding: '6px 10px' }}><b>Cafeteria:</b> {t.reply}{t.refund ? ` · ${rupees(t.refund)} refunded` : ''}</span>}</span>
                <span className={'tag ' + (t.status === 'Open' ? 'warn' : 'good')}>{t.status === 'Open' ? 'Open' : 'Resolved'}</span>
              </div>
            ))}
          </>
        )}
        <Link to="/orders" className="small" style={{ textAlign: 'center', fontWeight: 600 }}>Go to my orders</Link>
      </div>
    </div>
  );
}
