import React, { useState } from 'react';
import { CATEGORIES, STATIONS } from '@foodhub/data';
import { VegMark, Plate, Switch, rupees, Modal, Field, Icon, downloadCsv, useToast } from '@foodhub/ui';
import { Chips, useQuery, SearchNote, Locked } from './shared.jsx';
import { useAdmin, can } from '../store.jsx';

const SLOTS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
const COLORS = [['#E8B85C', '#C2410C'], ['#F2D27A', '#3E8E5E'], ['#C68B59', '#F4EEDC'], ['#BFE3A8', '#3E8E5E']];

function parseCsv(text) {
  const rows = text.replace(/\r/g, '').split('\n').filter(Boolean).map(r => r.split(',').map(c => c.replace(/^"|"$/g, '').trim()));
  const head = rows.shift()?.map(h => h.toLowerCase()) || [];
  const ix = k => head.indexOf(k);
  if (ix('name') < 0) throw new Error('The first row must have a "name" column');
  return rows.map(r => ({ name: r[ix('name')], price: ix('price') >= 0 ? r[ix('price')] : '', limit: ix('limit') >= 0 ? r[ix('limit')] : '' }));
}

function AddDish({ onClose }) {
  const { menu, setMenu, log } = useAdmin();
  const toast = useToast();
  const [f, setF] = useState({ name: '', cat: 'Meals', station: 'North Indian', price: '', limit: '50', time: '10', veg: true, tag: '' });
  const [tried, setTried] = useState(false);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const err = {
    name: f.name.trim().length < 3 ? 'At least 3 letters' : menu.some(m => m.name.toLowerCase() === f.name.trim().toLowerCase()) ? 'A dish with this name exists' : '',
    price: !(+f.price >= 5 && +f.price <= 2000) ? '₹5 to ₹2,000' : '',
    limit: !(+f.limit >= 1 && +f.limit <= 1000) ? '1 to 1,000' : '',
    time: !(+f.time >= 1 && +f.time <= 60) ? '1 to 60 minutes' : ''
  };
  function save() {
    setTried(true);
    if (Object.values(err).some(Boolean)) return;
    const [c1, c2] = COLORS[menu.length % COLORS.length];
    const id = f.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    setMenu(m => [...m, { id, name: f.name.trim(), cat: f.cat, station: f.station, price: +f.price, limit: +f.limit, time: +f.time, veg: f.veg, tag: f.tag.trim() || 'New', c1, c2, sold: 0, live: false, slots: ['Lunch'] }]);
    log(`Added dish ${f.name.trim()} at ${rupees(+f.price)}`);
    toast(`${f.name.trim()} added. It is hidden until you switch it live.`);
    onClose();
  }
  const e = k => (tried ? err[k] : '');
  return (
    <Modal title="Add a dish" onClose={onClose} width={520} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Add dish</button></>}>
      <Field label="Name" error={e('name')}><input className="input" autoFocus value={f.name} onChange={x => set('name', x.target.value)} placeholder="e.g. Paneer tikka wrap" /></Field>
      <div style={{ display: 'flex', gap: 10 }}>
        <Field label="Category" style={{ flex: 1 }}><select className="input" value={f.cat} onChange={x => set('cat', x.target.value)}>{CATEGORIES.slice(1).map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Station" style={{ flex: 1 }}><select className="input" value={f.station} onChange={x => set('station', x.target.value)}>{STATIONS.slice(1).map(c => <option key={c}>{c}</option>)}</select></Field>
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <Field label="Price (₹)" style={{ flex: 1 }} error={e('price')}><input className="input" inputMode="numeric" value={f.price} onChange={x => set('price', x.target.value.replace(/\D/g, ''))} /></Field>
        <Field label="Daily limit" style={{ flex: 1 }} error={e('limit')}><input className="input" inputMode="numeric" value={f.limit} onChange={x => set('limit', x.target.value.replace(/\D/g, ''))} /></Field>
        <Field label="Prep (min)" style={{ flex: 1 }} error={e('time')}><input className="input" inputMode="numeric" value={f.time} onChange={x => set('time', x.target.value.replace(/\D/g, ''))} /></Field>
      </div>
      <Field label="Short description"><input className="input" maxLength={40} value={f.tag} onChange={x => set('tag', x.target.value)} placeholder="e.g. Smoky, with mint chutney" /></Field>
      <div className="seg"><button className={f.veg ? 'on' : ''} onClick={() => set('veg', true)}>Vegetarian</button><button className={!f.veg ? 'on' : ''} onClick={() => set('veg', false)}>Non-vegetarian</button></div>
    </Modal>
  );
}

function Upload({ onClose }) {
  const { menu, setMenu, log, user } = useAdmin();
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const priceOk = can(user, 'editPrices');
  function read(file) {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) { setErr('Save the sheet as CSV (File → Save as → CSV) and upload that.'); return; }
    const r = new FileReader();
    r.onload = () => {
      try {
        const parsed = parseCsv(String(r.result)).map(x => {
          const m = menu.find(d => d.name.toLowerCase() === (x.name || '').toLowerCase());
          const price = x.price === '' ? null : +x.price, limit = x.limit === '' ? null : +x.limit;
          const problem = !m ? 'Not on the menu' : price !== null && (!(price >= 5 && price <= 2000)) ? 'Bad price' : limit !== null && (!(limit >= m.sold && limit <= 1000)) ? `Limit must be ${m.sold}–1000` : price !== null && !priceOk && price !== m.price ? 'Only the admin can change prices' : '';
          return { ...x, m, price, limit, problem };
        });
        setRows(parsed); setErr('');
      } catch (e) { setErr(e.message); }
    };
    r.readAsText(file);
  }
  function apply() {
    const ok = rows.filter(r => !r.problem);
    setMenu(ms => ms.map(m => { const r = ok.find(x => x.m.id === m.id); return r ? { ...m, price: r.price ?? m.price, limit: r.limit ?? m.limit } : m; }));
    log(`Updated ${ok.length} dishes from a spreadsheet`);
    toast(`${ok.length} dishes updated${rows.length - ok.length ? `, ${rows.length - ok.length} skipped` : ''}`);
    onClose();
  }
  return (
    <Modal title="Update the menu from a spreadsheet" sub="Columns: name, price, limit. Leave a cell empty to keep the current value." onClose={onClose} width={620}
      footer={rows && <><button className="btn" onClick={() => setRows(null)}>Choose another file</button><button className="btn btn-primary" disabled={!rows.some(r => !r.problem)} onClick={apply}>Apply {rows.filter(r => !r.problem).length} changes</button></>}>
      {!rows ? (
        <>
          <label className="card" style={{ border: '2px dashed var(--line-2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 30, cursor: 'pointer', textAlign: 'center' }}>
            <Icon name="upload" size={30} color="var(--green)" /><b>Choose a CSV file</b><span className="tiny muted">Nothing changes until you check the preview</span>
            <input type="file" accept=".csv,text/csv" hidden onChange={e => read(e.target.files[0])} />
          </label>
          {err && <span className="fh-err">{err}</span>}
          <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => downloadCsv('foodhub-menu.csv', [['name', 'price', 'limit'], ...menu.map(m => [m.name, m.price, m.limit])])}><Icon name="download" size={16} />Download current menu as template</button>
        </>
      ) : (
        <table className="table" style={{ fontSize: 13 }}>
          <thead><tr><th>Dish</th><th style={{ textAlign: 'right' }}>Price</th><th style={{ textAlign: 'right' }}>Limit</th><th>Check</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i}><td>{r.name}</td>
              <td style={{ textAlign: 'right' }}>{r.m && r.price !== null && r.price !== r.m.price ? <><s className="muted">{rupees(r.m.price)}</s> {rupees(r.price)}</> : r.m ? rupees(r.m.price) : '—'}</td>
              <td style={{ textAlign: 'right' }}>{r.m && r.limit !== null && r.limit !== r.m.limit ? <><s className="muted">{r.m.limit}</s> {r.limit}</> : r.m?.limit ?? '—'}</td>
              <td>{r.problem ? <span className="tag bad">{r.problem}</span> : <span className="tag good">OK</span>}</td></tr>
          ))}</tbody>
        </table>
      )}
    </Modal>
  );
}

export default function Menu() {
  const toast = useToast();
  const q = useQuery();
  const { menu, setMenu, user, log } = useAdmin();
  const [cat, setCat] = useState('All');
  const list = menu.filter(x => (cat === 'All' || x.cat === cat) && (!q || x.name.toLowerCase().includes(q) || x.station.toLowerCase().includes(q)));
  const [sel, setSel] = useState((list[0] || menu[0]).id);
  const m = menu.find(x => x.id === sel) || menu[0];
  const [price, setPrice] = useState(String(m.price));
  const [limit, setLimit] = useState(String(m.limit));
  const [slots, setSlots] = useState(m.slots);
  const [modal, setModal] = useState(null);
  const [confirmJump, setConfirmJump] = useState(false);
  const priceOk = can(user, 'editPrices'), limitOk = can(user, 'editLimits');

  const dirty = +price !== m.price || +limit !== m.limit || slots.join() !== m.slots.join();
  const err = {
    price: !(+price >= 5 && +price <= 2000) ? 'Price must be ₹5 to ₹2,000' : '',
    limit: !(+limit >= 1 && +limit <= 1000) ? '1 to 1,000' : +limit < m.sold ? `${m.sold} already sold today, so the limit cannot go below that` : '',
    slots: !slots.length ? 'Pick at least one serving time' : ''
  };
  const bigJump = Math.abs(+price - m.price) / m.price > 0.2;

  function pick(id) {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    const d = menu.find(x => x.id === id); setSel(id); setPrice(String(d.price)); setLimit(String(d.limit)); setSlots(d.slots); setConfirmJump(false);
  }
  function save() {
    if (Object.values(err).some(Boolean)) { toast('Fix the highlighted fields', 'bad'); return; }
    if (bigJump && !confirmJump) { setConfirmJump(true); return; }
    setMenu(ms => ms.map(x => x.id === m.id ? { ...x, price: +price, limit: +limit, slots } : x));
    log(`${m.name}: ${+price !== m.price ? `price ${rupees(m.price)} → ${rupees(+price)} ` : ''}${+limit !== m.limit ? `limit ${m.limit} → ${limit} ` : ''}${slots.join() !== m.slots.join() ? `times ${slots.join(', ')}` : ''}`);
    toast(`${m.name} saved. The apps show it within a minute.`);
    setConfirmJump(false);
  }
  function toggleLive(x, v) {
    if (v && x.sold >= x.limit) { toast(`${x.name} already hit today's limit. Raise the limit first.`, 'bad'); return; }
    setMenu(ms => ms.map(d => d.id === x.id ? { ...d, live: v } : d));
    log(`${x.name} ${v ? 'back on' : 'taken off'} the menu`);
  }

  return (
    <div className="row">
      <section className="card" style={{ flex: '2 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {CATEGORIES.map(c => <button key={c} className={'chip' + (c === cat ? ' on' : '')} style={{ height: 36, fontSize: 13, fontWeight: 600 }} onClick={() => setCat(c)}>{c}</button>)}
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            {limitOk && <button className="btn" onClick={() => setModal('upload')}><Icon name="upload" size={16} />Upload Excel</button>}
            {can(user, 'addDish') && <button className="btn btn-primary" onClick={() => setModal('add')}>+ Add dish</button>}
          </span>
        </div>
        <SearchNote q={q} count={list.length} />
        <div className="scroll-x"><table className="table">
          <thead><tr><th scope="col" style={{ width: '32%' }}>Dish</th><th scope="col">Station</th><th scope="col" style={{ textAlign: 'right' }}>Price</th><th scope="col" style={{ width: '20%' }}>Sold / limit</th><th scope="col">Live</th><th scope="col"><span className="sr-only">Edit</span></th></tr></thead>
          <tbody>
            {list.map(x => {
              const pct = Math.round(x.sold / x.limit * 100);
              return (
                <tr key={x.id} className={x.id === sel ? 'sel' : ''}>
                  <th scope="row"><span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><VegMark veg={x.veg} />{x.name}</span></th>
                  <td className="muted">{x.station}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{rupees(x.price)}</td>
                  <td><span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="tiny muted">{x.sold} / {x.limit}{pct >= 100 ? ' · sold out' : ''}</span><span className="bar" style={{ height: 6 }}><div style={{ height: 6, width: Math.min(100, pct) + '%', background: pct >= 100 ? 'var(--coral)' : pct > 75 ? 'var(--saffron)' : '#3FAE6A' }} /></span></span></td>
                  <td><Switch label={`${x.name} live on menu`} on={x.live && x.sold < x.limit} onChange={v => (limitOk ? toggleLive(x, v) : toast('Ask the admin to change this', 'bad'))} /></td>
                  <td><button className="btn" style={{ height: 34, fontSize: 12, color: 'var(--green)' }} onClick={() => pick(x.id)}>Edit</button></td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      </section>
      <section className="card" style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14, position: 'sticky', top: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><Plate c1={m.c1} c2={m.c2} /><div style={{ display: 'flex', flexDirection: 'column' }}><span className="tiny muted">Editing{dirty ? ' · unsaved' : ''}</span><b style={{ font: '800 21px var(--display)' }}>{m.name}</b></div></div>
        <Field label="Price (₹)" error={err.price}>
          <input className={'input' + (err.price ? ' bad' : '')} inputMode="numeric" disabled={!priceOk} value={price} onChange={e => { setPrice(e.target.value.replace(/\D/g, '')); setConfirmJump(false); }} />
        </Field>
        {!priceOk && <Locked text="Only the cafeteria admin can change prices" />}
        <Field label="Daily limit" error={err.limit} hint={`${m.sold} sold so far today`}><input className={'input' + (err.limit ? ' bad' : '')} inputMode="numeric" disabled={!limitOk} value={limit} onChange={e => setLimit(e.target.value.replace(/\D/g, ''))} /></Field>
        <div className="label">Served during<Chips options={SLOTS} value={slots} disabled={!limitOk} onChange={s => setSlots(x => x.includes(s) ? x.filter(y => y !== s) : [...x, s])} />{err.slots && <span className="fh-err">{err.slots}</span>}</div>
        <div style={{ background: 'var(--cream)', borderRadius: 12, padding: '10px 12px', fontSize: 13, lineHeight: 1.6 }}><b>Spice level</b> · None, Mild, Medium, Andhra hot<br /><b>Size</b> · Regular, Large +₹30<br /><b>Add-ons</b> · Chutney +₹10, Ghee roast +₹20, Cheese +₹25</div>
        {confirmJump && <div className="notice warn"><Icon name="alert" size={16} /><span>That is a {Math.round((+price - m.price) / m.price * 100)}% change. Press save again to confirm.</span></div>}
        <button className="btn btn-primary btn-block" style={{ height: 48 }} disabled={!dirty || !limitOk} onClick={save}>{dirty ? (confirmJump ? 'Yes, save new price' : 'Save changes') : 'Saved'}</button>
      </section>
      {modal === 'add' && <AddDish onClose={() => setModal(null)} />}
      {modal === 'upload' && <Upload onClose={() => setModal(null)} />}
    </div>
  );
}
