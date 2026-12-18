import React, { useState } from 'react';
import { rupees, Icon, Modal, Field, useToast } from '@foodhub/ui';
import { useAdmin } from '../../store.jsx';
import { InvoiceDoc, MONTHS, MONTH } from '../corp-shared.jsx';
import { statusTag } from '../shared.jsx';

export default function Invoices() {
  const toast = useToast();
  const { user, companies, invoices, setInvoices, log } = useAdmin();
  const c = companies.find(x => x.id === user.company);
  const [open, setOpen] = useState(null);
  const [dispute, setDispute] = useState(null);
  const [note, setNote] = useState('');
  const amount = m => (m === MONTH ? c.spent : Math.round(c.spent * (m === 'Nov' ? 0.92 : 0.86)));
  const status = m => invoices[`${c.id}-${m}`] || (m === MONTH ? 'Not issued yet' : 'Due');

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 className="h2">Monthly invoices · {c.name}</h2>
      <table className="table">
        <thead><tr><th scope="col">Month</th><th scope="col" style={{ textAlign: 'right' }}>Amount</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{[...MONTHS].reverse().map(([m, label]) => {
          const s = status(m);
          return (
            <tr key={m}><th scope="row">{label}</th><td style={{ textAlign: 'right', fontWeight: 700 }}>{rupees(amount(m))}</td><td>{s === 'Not issued yet' ? <span className="tag plain">Running total</span> : statusTag(s)}</td>
              <td style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button className="btn" style={{ height: 34, fontSize: 12 }} disabled={s === 'Not issued yet'} onClick={() => setOpen(m)}><Icon name="receipt" size={14} />View</button>
                {s === 'Sent' && <button className="btn" style={{ height: 34, fontSize: 12, color: 'var(--nonveg)' }} onClick={() => { setDispute(m); setNote(''); }}>Dispute</button>}
              </td></tr>
          );
        })}</tbody>
      </table>
      <span className="tiny muted">The December invoice is issued by the cafeteria on 31 Dec. Pay by NEFT within 15 days.</span>
      {open && <InvoiceDoc company={c} month={open} status={status(open)} onClose={() => setOpen(null)} />}
      {dispute && (
        <Modal title="Dispute this invoice" sub={MONTHS.find(x => x[0] === dispute)[1]} onClose={() => setDispute(null)}
          footer={<><button className="btn" onClick={() => setDispute(null)}>Cancel</button><button className="btn btn-primary" disabled={note.trim().length < 10} onClick={() => { setInvoices(x => ({ ...x, [`${c.id}-${dispute}`]: 'Disputed' })); log(`${c.name} disputed ${dispute} invoice: ${note.trim()}`); toast('Sent to the cafeteria admin'); setDispute(null); }}>Send</button></>}>
          <Field label="What looks wrong?" hint="At least 10 letters"><textarea className="input" autoFocus value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Catering on 12 Dec was cancelled but is still billed" /></Field>
        </Modal>
      )}
    </section>
  );
}
