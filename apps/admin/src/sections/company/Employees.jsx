import React, { useState } from 'react';
import { Modal, Field, Switch, Icon, downloadCsv, useToast } from '@foodhub/ui';
import { useAdmin } from '../../store.jsx';
import { AllowanceRules } from '../corp-shared.jsx';
import { useQuery, SearchNote } from '../shared.jsx';

export default function Employees() {
  const toast = useToast();
  const q = useQuery();
  const { user, companies, employees, setEmployees, log } = useAdmin();
  const c = companies.find(x => x.id === user.company);
  const all = employees[c.id] || [];
  const list = all.filter(e => !q || e.name.toLowerCase().includes(q) || e.email.includes(q) || e.team.toLowerCase().includes(q));
  const teams = [...new Set([...c.team.map(t => t[0]), ...all.map(e => e.team)])];
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: '', email: '', team: teams[0] || '' });
  const [tried, setTried] = useState(false);
  const em = f.email.trim().toLowerCase();
  const err = {
    name: f.name.trim().length < 2 ? 'Enter a name' : '',
    email: !/^[^@\s]+@[^@\s]+$/.test(em) ? 'Enter the work e-mail' : !em.endsWith('@' + c.domain) ? `Must be an @${c.domain} address` : all.some(e => e.email === em) ? 'Already on the list' : '',
    team: !f.team.trim() ? 'Pick a team' : ''
  };
  const set = list2 => setEmployees(x => ({ ...x, [c.id]: list2 }));

  function add() {
    setTried(true);
    if (Object.values(err).some(Boolean)) return;
    set([...all, { name: f.name.trim(), email: em, team: f.team.trim(), active: true }]);
    log(`${c.name}: added ${em}`); toast(`${f.name.trim()} gets meal credit once they verify ${em} in the app`);
    setAdding(false); setF({ name: '', email: '', team: teams[0] || '' }); setTried(false);
  }
  function toggle(e, v) {
    set(all.map(x => x === e ? { ...x, active: v } : x));
    log(`${c.name}: credit ${v ? 'resumed' : 'paused'} for ${e.email}`);
    toast(v ? `Credit back on for ${e.name}` : `Credit paused for ${e.name}. It stops at their next order.`, v ? 'ok' : 'info');
  }
  function remove(e) {
    if (!window.confirm(`Remove ${e.name}? Use this when someone leaves ${c.name}.`)) return;
    set(all.filter(x => x !== e)); log(`${c.name}: removed ${e.email}`); toast(`${e.name} removed`);
  }

  return (
    <>
      <div className="row">
        <section className="card" style={{ flex: '2 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 className="h2">{all.filter(e => e.active).length} of {all.length} employees get credit</h2>
            <span style={{ display: 'flex', gap: 8 }}>
              <button className="btn" onClick={() => downloadCsv(`${c.id}-employees.csv`, [['name', 'email', 'team', 'credit'], ...all.map(e => [e.name, e.email, e.team, e.active ? 'on' : 'paused'])])}><Icon name="download" size={16} />Export</button>
              <button className="btn btn-primary" onClick={() => setAdding(true)}>+ Add employee</button>
            </span>
          </div>
          <SearchNote q={q} count={list.length} />
          <div className="scroll-x"><table className="table">
            <thead><tr><th scope="col">Name</th><th scope="col">Work e-mail</th><th scope="col">Team</th><th scope="col">Meal credit</th><th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
            <tbody>{list.map(e => (
              <tr key={e.email}><th scope="row">{e.name}</th><td className="muted">{e.email}</td><td>{e.team}</td>
                <td><span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Switch label={`Meal credit for ${e.name}`} on={e.active} onChange={v => toggle(e, v)} /><span className="tiny muted">{e.active ? 'On' : 'Paused'}</span></span></td>
                <td><button className="btn" style={{ height: 32, fontSize: 12, color: 'var(--nonveg)', border: 0 }} onClick={() => remove(e)}>Remove</button></td></tr>
            ))}
            {!list.length && <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 24 }}>No employees yet</td></tr>}
            </tbody>
          </table></div>
        </section>
        <AllowanceRules company={c} />
      </div>
      {adding && (
        <Modal title="Add an employee" sub="They still verify the e-mail in the app before credit starts" onClose={() => setAdding(false)} footer={<><button className="btn" onClick={() => setAdding(false)}>Cancel</button><button className="btn btn-primary" onClick={add}>Add</button></>}>
          <Field label="Name" error={tried && err.name}><input className="input" autoFocus value={f.name} onChange={x => setF(v => ({ ...v, name: x.target.value }))} /></Field>
          <Field label="Work e-mail" error={tried && err.email}><input className="input" type="email" value={f.email} onChange={x => setF(v => ({ ...v, email: x.target.value }))} placeholder={`name@${c.domain}`} /></Field>
          <Field label="Team" error={tried && err.team}><input className="input" list="teams" value={f.team} onChange={x => setF(v => ({ ...v, team: x.target.value }))} /><datalist id="teams">{teams.map(t => <option key={t} value={t} />)}</datalist></Field>
        </Modal>
      )}
    </>
  );
}
