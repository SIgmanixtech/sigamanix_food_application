import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Icon, Plate, VegMark, rupees, Empty, useToast } from '@foodhub/ui';
import { MENU, isAvailable, remaining, TAX_RATE, dishName, currentWindow, todayKey, creditWindows } from '@foodhub/data';
import { api } from '@foodhub/api';
import { useStore } from '../store.jsx';
import { TopBar, LoginGate } from '../components.jsx';

// What a colleague sees after tapping the shared group link.
export default function JoinGroup() {
  const { code } = useParams();
  const toast = useToast();
  const { user, group, lang, company, creditLeft } = useStore();
  const [pick, setPick] = useState({});
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!/^[A-Z0-9]{4}$/i.test(code)) return <div className="screen"><TopBar title="Group order" back="/home" /><Empty icon="users" title="This link is not valid" text="Ask the person who shared it to send it again." action={<Link to="/home" className="btn btn-primary">Go to menu</Link>} /></div>;
  if (!user) return <LoginGate title="Join group order" text="Log in so the group knows it is you, and so your meal credit can be used for your share." />;

  // In the demo, a link with another code is a colleague's group closing in 40 minutes.
  const g = group && group.code === code.toUpperCase() ? group : { name: 'Lunch · Floor 2 team', host: 'Venu', cutoff: Date.now() + 40 * 60000, members: 4 };
  const closed = g.cutoff < Date.now() || g.done;
  const ids = Object.keys(pick).filter(id => pick[id] > 0);
  const sub = ids.reduce((s, id) => s + MENU.find(m => m.id === id).price * pick[id], 0);
  const total = sub + Math.round(sub * TAX_RATE);
  // Your share can use what is left of today's company credit, in a meal time the company pays for.
  const win = currentWindow();
  const credit = company && win && creditWindows(company).includes(win.id) ? Math.min(creditLeft(), total) : 0;

  async function pay() {
    setBusy(true);
    try { await api.placeOrder({ group: code, items: ids.map(id => [id, pick[id]]), total, creditAmount: credit, day: todayKey(), window: win?.id, phone: user.phone, email: user.email, companyId: user.companyId }); setJoined(true); }
    catch (e) { toast(e.message, 'bad'); }
    setBusy(false);
  }

  if (joined) {
    return (
      <div className="screen"><TopBar title="Group order" back="/home" />
        <div className="pad" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, textAlign: 'center' }}>
          <div className="pop" style={{ width: 84, height: 84, borderRadius: 42, background: 'var(--veg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={44} color="#fff" stroke={3} /></div>
          <h2 className="h1" style={{ fontSize: 24 }}>You are in</h2>
          <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>{ids.map(id => `${pick[id]}× ${MENU.find(m => m.id === id).name}`).join(', ')} added to “{g.name}”. It comes up on the floor run after {new Date(g.cutoff).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}.</p>
          <Link to="/home" className="btn btn-primary">Back to menu</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <TopBar title="Join group order" back="/home" />
      <div style={{ padding: '8px 16px 24px', display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
        <div style={{ background: 'var(--green)', color: 'var(--on-dark)', borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="tiny" style={{ color: 'var(--saffron)' }}>{g.host || user.name} invited you</span>
          <b style={{ font: '800 20px var(--display)' }}>{g.name}</b>
          <span className="small" style={{ color: 'var(--on-dark-2)' }}>{closed ? 'This group order is closed.' : `Add your dish before ${new Date(g.cutoff).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`}</span>
        </div>
        {closed ? <Empty icon="clock" title="Too late for this one" text="The cut-off has passed and the order is with the kitchen. You can still order on your own." action={<Link to="/home" className="btn btn-primary">Order on my own</Link>} /> : MENU.filter(m => isAvailable(m)).map(m => {
          const q = pick[m.id] || 0;
          return (
            <div key={m.id} className="card" style={{ padding: 10, display: 'flex', gap: 12, alignItems: 'center' }}>
              <Plate c1={m.c1} c2={m.c2} size={44} />
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><VegMark veg={m.veg} /><b style={{ fontSize: 14 }}>{dishName(m, lang)}</b></span><span className="tiny muted">{rupees(m.price)}</span></span>
              {q === 0 ? <button className="btn" style={{ height: 36, borderColor: 'var(--green)', color: 'var(--green)' }} onClick={() => setPick(p => ({ ...p, [m.id]: 1 }))}>Add</button>
                : <span className="stepper dark"><button aria-label="Fewer" onClick={() => setPick(p => ({ ...p, [m.id]: q - 1 }))}>−</button><span>{q}</span><button aria-label="More" onClick={() => setPick(p => ({ ...p, [m.id]: Math.min(remaining(m), q + 1) }))}>+</button></span>}
            </div>
          );
        })}
      </div>
      {!closed && (
        <div className="footer-bar">
          <span style={{ display: 'flex', flexDirection: 'column' }}><span className="tiny muted">{credit ? `${rupees(credit)} meal credit` : 'Your share'}</span><b style={{ font: '800 20px var(--display)' }}>{rupees(total - credit)}</b></span>
          <button className="btn btn-primary" style={{ flex: 1, height: 56, borderRadius: 28, fontSize: 16 }} disabled={!ids.length || busy} onClick={pay}>{busy ? 'Paying…' : ids.length ? 'Pay my share and join' : 'Pick your dish'}</button>
        </div>
      )}
    </div>
  );
}
