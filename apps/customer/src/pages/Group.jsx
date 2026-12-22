import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon, rupees, Modal, Field, useToast } from '@foodhub/ui';
import { GROUP_MEMBERS, byId, PLACES, TAX_RATE, floorRunSlots, fmtMins, todayKey, tomorrowKey, remaining, creditWindows } from '@foodhub/data';
import { api } from '@foodhub/api';
import { useStore } from '../store.jsx';
import { TopBar, LoginGate } from '../components.jsx';

const sum = items => items.reduce((s, [id, q]) => s + byId(id).price * q, 0);
const withTax = n => n + Math.round(n * TAX_RATE);

function StartGroup() {
  const { setGroup, place } = useStore();
  const runs = floorRunSlots(new Date(), 4);
  const [name, setName] = useState(`Lunch · ${place.where.split(' · ')[0]} team`);
  const [run, setRun] = useState(0);
  const [placeId, setPlaceId] = useState(place.id);
  const r = runs[run];

  function start() {
    const base = new Date(); if (r.tomorrow) base.setDate(base.getDate() + 1);
    base.setHours(Math.floor(r.at / 60), r.at % 60, 0, 0);
    const code = Math.random().toString(36).slice(2, 6).toUpperCase();
    setGroup({ code, name: name.trim() || 'Team lunch', runAt: base.getTime(), cutoff: base.getTime() - 15 * 60000, window: r.window, day: r.tomorrow ? tomorrowKey() : todayKey(), placeId, members: GROUP_MEMBERS.map(m => ({ ...m })), split: 'each', created: Date.now() });
  }

  return (
    <div className="screen">
      <TopBar title="Group order" />
      <div style={{ padding: '8px 16px 24px', display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }}>
        <div style={{ background: 'var(--green)', color: 'var(--on-dark)', borderRadius: 22, padding: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Icon name="users" size={30} color="var(--saffron)" />
          <b style={{ font: '800 22px var(--display)' }}>Order lunch together</b>
          <span className="small" style={{ color: 'var(--on-dark-2)', lineHeight: 1.5 }}>Share one link. Everyone picks their own dish and pays their share. It all comes up on one floor run.</span>
        </div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Group name"><input className="input" maxLength={40} value={name} onChange={e => setName(e.target.value)} /></Field>
          <div className="label">Floor run
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {runs.map((x, i) => <button key={x.at + '' + x.tomorrow} className={'pick' + (i === run ? ' on' : '')} onClick={() => setRun(i)}><b>{fmtMins(x.at)}</b><span style={{ fontSize: 11, opacity: .8 }}>{x.tomorrow ? 'Tomorrow' : 'Cut-off ' + fmtMins(x.at - 15)}</span></button>)}
            </div>
          </div>
          <Field label="Deliver to"><select className="input" value={placeId} onChange={e => setPlaceId(e.target.value)}>{PLACES.filter(p => p.kind !== 'table').map(p => <option key={p.id} value={p.id}>{p.label} · {p.where}</option>)}</select></Field>
        </div>
        <div className="notice info"><Icon name="clock" size={16} /><span>People can join until 15 minutes before the run. After that the order is locked and goes to the kitchen.</span></div>
      </div>
      <div className="footer-bar"><button className="btn btn-primary" style={{ flex: 1, height: 56, borderRadius: 28, fontSize: 16 }} onClick={start}>Create group and get link</button></div>
    </div>
  );
}

export default function Group() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, lines, group, setGroup, company, creditLeft, recordOrder } = useStore();
  const [copied, setCopied] = useState(false);
  const [unpaidAsk, setUnpaidAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []);

  if (!user) return <LoginGate title="Group order" text="Group orders need a login so your team knows who ordered what, and who has paid." />;
  if (!group || group.done) return <StartGroup />;

  const place = PLACES.find(p => p.id === group.placeId) || PLACES[0];
  const myItems = lines.map(l => [l.id, l.qty]);
  const myAmount = lines.reduce((s, l) => s + l.unit * l.qty, 0);
  const members = [{ name: user.name + ' (you)', items: myItems, amount: myAmount, paid: false, me: true }, ...group.members.filter(m => !m.dropped).map(m => ({ ...m, amount: sum(m.items) }))];
  const total = members.reduce((s, m) => s + m.amount, 0);
  const unpaid = members.filter(m => !m.me && !m.paid);
  const msLeft = group.cutoff - Date.now();
  const closed = msLeft <= 0;
  const link = `order.foodhub.in/g/${group.code}`;
  const split = group.split;
  const myTotal = withTax(split === 'me' ? total : myAmount);
  const creditOk = !!company && creditWindows(company).includes(group.window);
  // Meal credit covers only your own share. It cannot pay for colleagues.
  const credit = creditOk ? Math.min(creditLeft(group.day), withTax(myAmount)) : 0;
  const youPay = myTotal - credit;
  const countdown = closed ? 'Closed' : msLeft > 3600e3 ? `Closes ${new Date(group.cutoff).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : `Closes in ${Math.floor(msLeft / 60000)}:${String(Math.floor(msLeft / 1000) % 60).padStart(2, '0')}`;

  function share() {
    const url = 'https://' + link;
    if (navigator.share) navigator.share({ title: 'FoodHub group order', text: `Add your lunch to "${group.name}" before ${new Date(group.cutoff).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  }

  function setSplit(s) { setGroup(g => ({ ...g, split: s })); }

  async function place_(dropUnpaid = false) {
    if (!myItems.length) { toast('Add your own dishes first', 'bad'); return; }
    if (split === 'each' && unpaid.length && !dropUnpaid) { setUnpaidAsk(true); return; }
    const keep = members.filter(m => m.me || split === 'me' || m.paid);
    const counts = {};
    keep.forEach(m => m.items.forEach(([id, q]) => { counts[id] = (counts[id] || 0) + q; }));
    const short = Object.keys(counts).find(id => counts[id] > remaining(byId(id)));
    if (short) { toast(`Only ${remaining(byId(short))} ${byId(short).name} left today. Ask someone to change their dish.`, 'bad'); return; }
    setBusy(true);
    try {
      const allLines = keep.flatMap(m => m.items.map(([id, q]) => ({ key: m.name + id, id, qty: q, unit: byId(id).price, opts: null, note: m.me ? '' : 'For ' + m.name })));
      const sub = allLines.reduce((s, l) => s + l.qty * l.unit, 0);
      const order = await api.placeOrder({ items: allLines, mode: 'desk', group: group.code, placeObj: place, total: withTax(sub), creditAmount: credit, day: group.day, window: group.window, phone: user.phone, email: user.email, companyId: user.companyId, cust: `${user.name} · group of ${keep.length}`, pay: [credit ? `Company credit ${rupees(credit)}` : '', youPay ? `UPI ${rupees(youPay)}` : ''].filter(Boolean).join(' · '), slotLabel: new Date(group.runAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) });
      const earned = Math.floor(youPay / 10);
      recordOrder({
        id: order.id, code: order.code, lines: allLines, mode: 'desk', where: `${place.label} · ${place.where}`, slotLabel: new Date(group.runAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }),
        subtotal: sub, discount: 0, tax: Math.round(sub * TAX_RATE), fee: 0, total: withTax(sub), company: credit, you: youPay, companyName: credit ? company.name : null, payWith: 'UPI · GPay',
        at: Date.now(), day: group.day, stage: 0, status: 'active', eta: 20, group: group.name, earned
      }, null, earned);
      setGroup(g => ({ ...g, done: true }));
      nav('/track/' + order.id, { replace: true });
    } catch (e) { toast(e.message, 'bad'); }
    setBusy(false);
  }

  return (
    <div className="screen">
      <TopBar title="Group order" right={<button className="btn" style={{ height: 38, border: 0, color: 'var(--nonveg)' }} onClick={() => { if (window.confirm('End this group order? Everyone who paid gets a full refund.')) setGroup(null); }}>End</button>} />
      <div style={{ padding: '8px 16px 24px', display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}>
        <div style={{ background: 'var(--green)', color: 'var(--on-dark)', borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}><b style={{ font: '700 18px var(--display)' }}>{group.name}</b><span className="tiny" style={{ color: closed ? 'var(--coral)' : 'var(--saffron)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{countdown}</span></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(244,241,232,.1)', borderRadius: 14, padding: '10px 12px' }}>
            <Icon name="share" size={18} color="var(--saffron)" /><span style={{ flex: 1, fontSize: 14, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{link}</span>
            <button className="btn btn-saffron" style={{ height: 36, whiteSpace: 'nowrap', flex: 'none' }} onClick={share} disabled={closed}>{copied ? 'Copied' : 'Share'}</button>
          </div>
          <span className="tiny" style={{ color: 'var(--on-dark-2)' }}>To {place.label} · {place.where}. Share on WhatsApp or Slack. Everyone adds their own dish before the cut-off.</span>
        </div>
        <h2 className="h2">{members.length} people · {rupees(total)}</h2>
        {members.map(m => (
          <div key={m.name} className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14 }}>
            <span style={{ width: 40, height: 40, borderRadius: 20, background: m.me ? 'var(--saffron)' : 'var(--cream-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '800 15px var(--display)', flex: 'none' }}>{m.name[0]}</span>
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}><b style={{ fontSize: 14 }}>{m.name}</b><span className="tiny muted">{m.items.length ? m.items.map(([id, q]) => `${q}× ${byId(id).name}`).join(', ') : 'No dishes yet. Add yours from the menu.'}</span></span>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}><b>{rupees(m.amount)}</b>{split === 'each' && !m.me && <span className={'tag ' + (m.paid ? 'good' : 'warn')}>{m.paid ? 'Paid' : 'To pay'}</span>}{split === 'each' && m.me && <span className="tag warn">You pay</span>}</span>
          </div>
        ))}
        {!closed && <Link to="/home" className="btn" style={{ alignSelf: 'flex-start' }}><Icon name="plus" size={16} />{myItems.length ? 'Change my dishes' : 'Add my dishes'}</Link>}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <b style={{ fontSize: 15 }}>Who pays?</b>
          <div className="seg"><button className={split === 'each' ? 'on' : ''} onClick={() => setSplit('each')}>Everyone pays own share</button><button className={split === 'me' ? 'on' : ''} onClick={() => setSplit('me')}>I pay for all</button></div>
          <span className="tiny muted">{split === 'each' ? 'Each person gets a UPI request for their share. Meal credit applies to each person.' : `You pay ${rupees(withTax(total))} with tax. Your meal credit covers only your own dishes; it cannot pay for colleagues.`}</span>
          {credit > 0 && <span className="tiny" style={{ color: 'var(--veg)', fontWeight: 600 }}>{company.name} meal credit: −{rupees(credit)}</span>}
        </div>
      </div>
      <div className="footer-bar">
        <button className="btn btn-primary" style={{ flex: 1, height: 56, borderRadius: 28, fontSize: 16 }} disabled={busy || !myItems.length} onClick={() => place_()}>
          {busy ? 'Placing…' : !myItems.length ? 'Add your dishes first' : `Place group order · ${rupees(youPay)}`}
        </button>
      </div>

      {unpaidAsk && (
        <Modal title={`${unpaid.length} ${unpaid.length === 1 ? 'person has' : 'people have'} not paid`} sub={unpaid.map(m => `${m.name} · ${rupees(m.amount)}`).join(' · ')} onClose={() => setUnpaidAsk(false)}>
          <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>The kitchen only cooks dishes that are paid for. What should we do?</p>
          <button className="btn btn-block" onClick={() => { setUnpaidAsk(false); toast(`Reminder sent to ${unpaid.map(m => m.name).join(', ')} on WhatsApp`, 'info'); }}><Icon name="bell" size={18} />Send them a reminder</button>
          <button className="btn btn-block" onClick={() => { setUnpaidAsk(false); setSplit('me'); }}><Icon name="card" size={18} />I will pay for them</button>
          <button className="btn btn-primary btn-block" onClick={() => { setUnpaidAsk(false); setGroup(g => ({ ...g, members: g.members.map(m => (unpaid.some(u => u.name === m.name) ? { ...m, dropped: true } : m)) })); place_(true); }}>Place without them</button>
        </Modal>
      )}
    </div>
  );
}
