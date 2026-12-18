import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '@foodhub/ui';

const TONE = { New: 'info', Preparing: 'warn', Ready: 'good', 'On floor run': 'info', Delayed: 'bad', Completed: 'plain', Cancelled: 'bad', Pending: 'warn', Approved: 'good', Declined: 'bad', Paid: 'plain', Sent: 'good', Due: 'warn', Disputed: 'bad' };
export const statusTag = s => <span className={'tag ' + (TONE[s] || 'plain')}>{s}</span>;

export function Chips({ options, value, onChange, disabled }) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {options.map(o => {
        const on = Array.isArray(value) ? value.includes(o) : value === o;
        return <button type="button" key={o} disabled={disabled} className={'pick' + (on ? ' on' : '')} style={{ height: 36, flexDirection: 'row', fontWeight: 600 }} onClick={() => onChange(o)} aria-pressed={on}>{o}</button>;
      })}
    </div>
  );
}

// The search box in the header puts ?q= in the address; sections filter by it.
export function useQuery() {
  const [p] = useSearchParams();
  return (p.get('q') || '').trim().toLowerCase();
}

export function SearchNote({ q, count }) {
  if (!q) return null;
  return <div className="notice info"><Icon name="search" size={16} /><span>Showing {count} result{count === 1 ? '' : 's'} for “{q}”. Clear the search box to see everything.</span></div>;
}

export function Locked({ text }) {
  return <span className="tiny muted" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Icon name="lock" size={13} />{text}</span>;
}
