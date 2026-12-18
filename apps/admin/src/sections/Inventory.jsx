import React, { useState } from 'react';
import { Modal, Field, Icon, useToast } from '@foodhub/ui';
import { useAdmin, can } from '../store.jsx';
import { useQuery, SearchNote } from './shared.jsx';

const SUPPLIERS = [['Sri Lakshmi Rice Traders', 'Mon, Thu'], ['Fresh Farm Dairy', 'Daily 7 AM'], ['Green Basket Veg', 'Daily 6 AM'], ['Royal Poultry', 'Tue, Fri']];
const WASTE_TYPES = ['Cooked, not sold', 'Expired stock', 'Plate returns'];
const num = v => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');

export default function Inventory() {
  const toast = useToast();
  const q = useQuery();
  const { inventory, setInventory, wastage, setWastage, user, log } = useAdmin();
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [counts, setCounts] = useState({});
  const allowed = can(user, 'receiveStock');
  const list = inventory.filter(i => !q || i.name.toLowerCase().includes(q) || i.sup.toLowerCase().includes(q));
  const totalWaste = wastage.reduce((s, w) => s + w.kg, 0);

  function receive() {
    const i = inventory.find(x => x.name === form.item), qty = +form.qty;
    if (!i) { toast('Pick an ingredient', 'bad'); return; }
    if (!(qty > 0 && qty <= i.par * 3)) { toast(`Quantity must be between 0 and ${i.par * 3} ${i.unit}`, 'bad'); return; }
    if (!form.bill?.trim()) { toast('Enter the supplier bill number for the audit trail', 'bad'); return; }
    setInventory(inv => inv.map(x => x.name === i.name ? { ...x, qty: Math.round((x.qty + qty) * 10) / 10, po: null } : x));
    log(`Received ${qty} ${i.unit} ${i.name} (bill ${form.bill.trim()})`);
    toast(`${i.name}: +${qty} ${i.unit}`); setModal(null);
  }
  function closing() {
    const changed = inventory.filter(i => counts[i.name] !== undefined && counts[i.name] !== '' && +counts[i.name] !== i.qty);
    const bad = changed.find(i => +counts[i.name] > i.qty);
    if (bad) { toast(`${bad.name}: count is higher than stock. Use "Receive stock" for deliveries.`, 'bad'); return; }
    const lost = changed.reduce((s, i) => s + (i.unit === 'kg' ? i.qty - +counts[i.name] : 0), 0);
    setInventory(inv => inv.map(i => (changed.includes(i) ? { ...i, qty: +counts[i.name] } : i)));
    if (lost > 0) setWastage(w => w.map(x => x.type === 'Expired stock' ? { ...x, kg: Math.round((x.kg + lost) * 10) / 10 } : x));
    log(`Closing stock entered for ${changed.length} items`);
    toast(changed.length ? `${changed.length} items updated${lost > 0 ? ` · ${lost.toFixed(1)} kg logged as unexplained loss` : ''}` : 'No differences found');
    setModal(null); setCounts({});
  }
  function logWaste() {
    const kg = +form.kg;
    if (!(kg > 0 && kg <= 100)) { toast('Enter 0.1 to 100 kg', 'bad'); return; }
    setWastage(w => w.map(x => x.type === form.type ? { ...x, kg: Math.round((x.kg + kg) * 10) / 10 } : x));
    log(`Logged ${kg} kg wastage: ${form.type}`); toast('Wastage logged'); setModal(null);
  }
  function reorder() {
    const i = inventory.find(x => x.name === form.item), qty = +form.qty;
    if (!(qty > 0)) { toast('Enter a quantity', 'bad'); return; }
    setInventory(inv => inv.map(x => x.name === i.name ? { ...x, po: { qty, at: Date.now(), by: user.name } } : x));
    log(`PO sent to ${i.sup}: ${qty} ${i.unit} ${i.name}`); toast(`Purchase order sent to ${i.sup}`); setModal(null);
  }

  return (
    <div className="row">
      <section className="card" style={{ flex: '2 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 className="h2">Stock levels</h2>
          {allowed && <span style={{ display: 'flex', gap: 8 }}><button className="btn" onClick={() => { setCounts({}); setModal('closing'); }}>Closing stock entry</button><button className="btn btn-primary" onClick={() => { setForm({ item: inventory[0].name, qty: '', bill: '' }); setModal('receive'); }}>+ Receive stock</button></span>}
        </div>
        <SearchNote q={q} count={list.length} />
        <div className="scroll-x"><table className="table">
          <thead><tr><th scope="col" style={{ width: '26%' }}>Ingredient</th><th scope="col">Supplier</th><th scope="col" style={{ width: '26%' }}>In stock</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
          <tbody>
            {list.map(i => {
              const pct = Math.round(i.qty / i.par * 100), low = pct < 25, mid = pct < 50;
              return (
                <tr key={i.name}>
                  <th scope="row">{i.name}</th><td className="muted">{i.sup}</td>
                  <td><span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span className="small">{i.qty} {i.unit} <span className="muted">of {i.par}</span></span><span className="bar" style={{ height: 6 }}><div style={{ height: 6, width: Math.min(100, pct) + '%', background: low ? 'var(--coral)' : mid ? 'var(--saffron)' : '#3FAE6A' }} /></span></span></td>
                  <td><span className={'tag ' + (low ? 'bad' : mid ? 'warn' : 'good')}>{low ? 'Low' : mid ? 'Watch' : 'OK'}</span></td>
                  <td>{i.po
                    ? <span className="tag good" title={`${i.po.qty} ${i.unit} by ${i.po.by}`}>PO sent · {i.po.qty} {i.unit}</span>
                    : <button className="btn" disabled={!allowed} style={{ height: 34, fontSize: 12, color: 'var(--green)' }} onClick={() => { setForm({ item: i.name, qty: String(Math.max(1, Math.round(i.par - i.qty))) }); setModal('reorder'); }}>Reorder</button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      </section>
      <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="h2">Wastage this week</h2>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><b style={{ font: '800 34px var(--display)' }}>{(totalWaste / 3.84).toFixed(1)}%</b><span className="small muted">{totalWaste.toFixed(1)} kg in total</span></div>
          {wastage.map(w => <div key={w.type} className="item-row"><span>{w.type}</span><b>{w.kg} kg</b></div>)}
          {allowed && <button className="btn" onClick={() => { setForm({ type: WASTE_TYPES[0], kg: '' }); setModal('waste'); }}>Log wastage</button>}
        </section>
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="h2">Suppliers</h2>
          {SUPPLIERS.map(([a, b]) => <div key={a} className="item-row"><span>{a}</span><span className="muted">{b}</span></div>)}
        </section>
      </div>

      {modal === 'receive' && (
        <Modal title="Receive stock" sub="Check the goods against the supplier bill first" onClose={() => setModal(null)} footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={receive}>Add to stock</button></>}>
          <Field label="Ingredient"><select className="input" value={form.item} onChange={e => setForm(f => ({ ...f, item: e.target.value }))}>{inventory.map(i => <option key={i.name}>{i.name}</option>)}</select></Field>
          <div style={{ display: 'flex', gap: 10 }}>
            <Field label={`Quantity (${inventory.find(i => i.name === form.item)?.unit})`} style={{ flex: 1 }}><input className="input" inputMode="decimal" autoFocus value={form.qty} onChange={e => setForm(f => ({ ...f, qty: num(e.target.value) }))} /></Field>
            <Field label="Supplier bill no." style={{ flex: 1 }}><input className="input" value={form.bill} onChange={e => setForm(f => ({ ...f, bill: e.target.value }))} placeholder="e.g. SL-2291" /></Field>
          </div>
        </Modal>
      )}
      {modal === 'closing' && (
        <Modal title="Closing stock entry" sub="Count what is left at the end of the day. Leave blank to skip an item." onClose={() => setModal(null)} width={560} footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={closing}>Save counts</button></>}>
          {inventory.map(i => {
            const c = counts[i.name], diff = c === undefined || c === '' ? null : +c - i.qty;
            return (
              <div key={i.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ flex: 1, fontSize: 14 }}><b>{i.name}</b><br /><span className="tiny muted">System: {i.qty} {i.unit}</span></span>
                {diff !== null && diff !== 0 && <span className={'tag ' + (diff > 0 ? 'bad' : 'warn')}>{diff > 0 ? '+' : ''}{diff.toFixed(1)}</span>}
                <input className="input" style={{ width: 100 }} inputMode="decimal" aria-label={`${i.name} counted`} value={c ?? ''} onChange={e => setCounts(x => ({ ...x, [i.name]: num(e.target.value) }))} />
              </div>
            );
          })}
        </Modal>
      )}
      {modal === 'waste' && (
        <Modal title="Log wastage" onClose={() => setModal(null)} footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={logWaste}>Log</button></>}>
          <div className="seg">{WASTE_TYPES.map(t => <button key={t} className={form.type === t ? 'on' : ''} onClick={() => setForm(f => ({ ...f, type: t }))}>{t}</button>)}</div>
          <Field label="Weight (kg)"><input className="input" inputMode="decimal" autoFocus value={form.kg} onChange={e => setForm(f => ({ ...f, kg: num(e.target.value) }))} /></Field>
        </Modal>
      )}
      {modal === 'reorder' && (() => {
        const i = inventory.find(x => x.name === form.item);
        return (
          <Modal title={`Reorder ${i.name}`} sub={`${i.sup} · in stock ${i.qty} of ${i.par} ${i.unit}`} onClose={() => setModal(null)} footer={<><button className="btn" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={reorder}>Send purchase order</button></>}>
            <Field label={`Quantity (${i.unit})`} hint="Suggested: enough to get back to the par level"><input className="input" inputMode="decimal" autoFocus value={form.qty} onChange={e => setForm(f => ({ ...f, qty: num(e.target.value) }))} /></Field>
            <div className="notice info"><Icon name="mail" size={16} /><span>The supplier gets the PO on WhatsApp. When the goods arrive, use “Receive stock”.</span></div>
          </Modal>
        );
      })()}
    </div>
  );
}
