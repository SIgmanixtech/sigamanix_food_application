import React from 'react';

const PATHS = {
  pin: 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  chevronDown: 'M6 9l6 6 6-6',
  back: 'M15 6l-6 6 6 6',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  check: 'M5 12l5 5 9-10',
  home: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  gift: 'M4 10h16v10H4zM2 7h20v3H2zM12 7v13M12 7c-2-4-6-4-6-1 0 1 1 1 6 1zM12 7c2-4 6-4 6-1 0 1-1 1-6 1z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  users: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M16 11a3 3 0 1 0 0-6M16 15c3 0 6 2 6 5',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  desk: 'M3 10h18M5 10v9M19 10v9M8 6h8v4H8z',
  bag: 'M6 8h12l-1 12H7L6 8zM9 8V6a3 3 0 0 1 6 0v2',
  dine: 'M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 2-2 6 0 8v10',
  card: 'M3 6h18v12H3zM3 10h18',
  cash: 'M3 7h18v10H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z',
  building: 'M4 20V8l8-4 8 4v12M9 20v-6h6v6',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5',
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 21h4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  grid: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  box: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  logout: 'M15 4h4v16h-4M10 16l4-4-4-4M14 12H3',
  wifiOff: 'M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 4-2.4M19 12.5a10 10 0 0 0-3-2M12 20h.01',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  plus: 'M12 5v14M5 12h14',
  monitor: 'M4 5h16v10H4zM8 19h8M12 15v4',
  chef: 'M7 14h10v6H7zM6 10a4 4 0 0 1 2-7.5A4 4 0 0 1 16 2.5 4 4 0 0 1 18 10',
  run: 'M13 4a2 2 0 1 0 0-.01M7 21l3-6 3 2v5M10 15l2-6 4 3h3M8 10l4-1',
  x: 'M6 6l12 12M18 6L6 18',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01',
  phone: 'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  print: 'M7 8V3h10v5M5 17H3V9h18v8h-2M7 14h10v7H7z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 0 1 5 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10',
  leaf: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7',
  filter: 'M4 5h16l-6 8v6l-4-2v-4z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  tag: 'M3 12V3h9l9 9-9 9zM7.5 7.5h.01'
};

export function Icon({ name, size = 20, color = 'currentColor', stroke = 2, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', ...style }}>
      <path d={PATHS[name] || ''} />
    </svg>
  );
}

export function VegMark({ veg = true }) {
  const c = veg ? 'var(--veg)' : 'var(--nonveg)';
  return (
    <span role="img" aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'}
      style={{ width: 12, height: 12, border: `1.5px solid ${c}`, borderRadius: 2, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
      <span style={{ width: 6, height: 6, borderRadius: 3, background: c }} />
    </span>
  );
}

export function Plate({ c1 = '#E8B85C', c2 = '#C2410C', size = 60 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden="true" style={{ flex: 'none' }}>
      <circle cx="30" cy="30" r="29" fill="#F1EEE4" />
      <circle cx="30" cy="30" r="20" fill={c1} />
      <circle cx="24" cy="26" r="6" fill={c2} />
      <circle cx="36" cy="34" r="4" fill={c2} />
    </svg>
  );
}

// The FoodHub wordmark. With `by`, it is the combined lockup: "by Sigmanix" on a second line under FoodHub.
export function Logo({ size = 24, dark = false, suffix, by = false }) {
  const mark = (
    <span style={{ font: `800 ${size}px var(--display)`, color: dark ? 'var(--on-dark)' : 'var(--ink)', letterSpacing: -0.5, whiteSpace: 'nowrap' }}>
      Food<span style={{ color: 'var(--saffron)' }}>Hub</span>
      {suffix && <span style={{ fontWeight: 500, color: dark ? 'var(--on-dark-2)' : 'var(--muted)' }}> {suffix}</span>}
    </span>
  );
  if (!by) return mark;
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: Math.round(size * 0.08), flexShrink: 0, whiteSpace: 'nowrap', lineHeight: 1.1 }}>
      {mark}
      <ByCompany height={Math.round(size * 0.85)} dark={dark} />
    </span>
  );
}

// The company behind FoodHub. Two versions of the wordmark: black letters for light backgrounds, cream for dark ones.
export const COMPANY = 'Sigmanix';
const COMPANY_LOGO = { light: new URL('./assets/sigmanix-logo.png', import.meta.url).href, dark: new URL('./assets/sigmanix-logo-on-dark.png', import.meta.url).href, ratio: 847 / 220 };
export function CompanyLogo({ height = 20, dark = false, style }) {
  const width = Math.round(height * COMPANY_LOGO.ratio);
  // Fixed width, so a flex column (align-items: stretch) cannot stretch it.
  return <img src={dark ? COMPANY_LOGO.dark : COMPANY_LOGO.light} alt={COMPANY} width={width} height={height} style={{ display: 'block', height, width, flexShrink: 0, ...style }} />;
}
// "by Sigmanix", shown under or beside the FoodHub wordmark.
export function ByCompany({ height = 16, dark = false, style }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: Math.round(height * 0.35), fontSize: Math.max(12, Math.min(22, Math.round(height * 0.5))), color: dark ? 'var(--on-dark-2)' : 'var(--muted)', ...style }}>
      by <CompanyLogo height={height} dark={dark} />
    </span>
  );
}

export function Switch({ on, onChange, label }) {
  return <button className="switch" role="switch" aria-checked={on ? 'true' : 'false'} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Stepper({ value, onChange, min = 0, dark = false }) {
  return (
    <span className={'stepper' + (dark ? ' dark' : '')}>
      <button aria-label="Fewer" onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <span>{value}</span>
      <button aria-label="More" onClick={() => onChange(value + 1)}>+</button>
    </span>
  );
}

export function Keypad({ onKey }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clr', '0', 'del'];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
      {keys.map(k => (
        <button key={k} onClick={() => onKey(k)}
          aria-label={k === 'del' ? 'Delete digit' : k === 'clr' ? 'Clear' : 'Digit ' + k}
          style={{ height: 54, borderRadius: 14, border: 0, background: k === 'del' || k === 'clr' ? 'var(--cream-3)' : '#fff', fontWeight: 700, fontSize: 20 }}>
          {k === 'del' ? '⌫' : k === 'clr' ? 'Clear' : k}
        </button>
      ))}
    </div>
  );
}

export function CodeBoxes({ value, length = 4, error = false }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
      {Array.from({ length }, (_, i) => (
        <span key={i} style={{ width: 56, height: 64, borderRadius: 14, background: '#fff', border: `2px solid ${error ? 'var(--nonveg)' : i === value.length ? 'var(--green)' : 'var(--line-2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', font: '800 28px var(--display)' }}>
          {value[i] || ''}
        </span>
      ))}
    </div>
  );
}

export const rupees = n => '₹' + Number(n).toLocaleString('en-IN');

/* ---------- shared building blocks added for the full frontend ---------- */

// Keeps a piece of state in localStorage so a refresh does not lose it.
// Saved in this browser, and kept in step when another tab or app changes the same key.
export function usePersisted(key, initial) {
  const last = React.useRef(null);
  const [value, setValue] = React.useState(() => {
    try { const raw = localStorage.getItem(key); last.current = raw; return raw == null ? (typeof initial === 'function' ? initial() : initial) : JSON.parse(raw); }
    catch { return typeof initial === 'function' ? initial() : initial; }
  });
  React.useEffect(() => {
    try {
      const raw = JSON.stringify(value);
      if (raw === last.current) return;
      last.current = raw;
      localStorage.setItem(key, raw);
      window.dispatchEvent(new CustomEvent('fh-live', { detail: { key } }));
    } catch { /* storage blocked */ }
  }, [key, value]);
  React.useEffect(() => {
    const on = e => {
      if (e.type === 'storage' ? e.key !== key && e.key !== null : e.detail?.key !== key && e.detail?.key !== '*') return;
      const raw = localStorage.getItem(key);
      if (raw === last.current) return;
      last.current = raw;
      try { setValue(raw == null ? (typeof initial === 'function' ? initial() : initial) : JSON.parse(raw)); } catch { /* corrupt */ }
    };
    window.addEventListener('storage', on);
    window.addEventListener('fh-live', on);
    return () => { window.removeEventListener('storage', on); window.removeEventListener('fh-live', on); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, setValue];
}

// Centered dialog on wide screens, bottom sheet on phones.
export function Modal({ title, sub, onClose, children, footer, width = 460, dark = false }) {
  React.useEffect(() => {
    const k = e => { if (e.key === 'Escape' && onClose) onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fh-overlay" onMouseDown={e => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className={'fh-modal' + (dark ? ' dark' : '')} role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <h2 className="h2" style={{ fontSize: 21 }}>{title}</h2>
            {sub && <span className="small muted">{sub}</span>}
          </div>
          {onClose && <button className="fh-x" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>}
        </div>
        <div className="fh-modal-body">{children}</div>
        {footer && <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>{footer}</div>}
      </div>
    </div>
  );
}

// Tiny toast system: wrap the app in <ToastHost>, then call useToast()('Saved').
const ToastCtx = React.createContext(() => {});
export function ToastHost({ children }) {
  const [items, setItems] = React.useState([]);
  const push = React.useCallback((text, tone = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setItems(x => [...x, { id, text, tone }]);
    setTimeout(() => setItems(x => x.filter(t => t.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fh-toasts" aria-live="polite">
        {items.map(t => (
          <div key={t.id} className={'fh-toast rise ' + t.tone}>
            <Icon name={t.tone === 'bad' ? 'alert' : t.tone === 'info' ? 'info' : 'check'} size={18} />{t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => React.useContext(ToastCtx);

// Field with label, hint and error line.
export function Field({ label, hint, error, children, style }) {
  return (
    <label className="label" style={style}>
      {label}
      {children}
      {error ? <span className="fh-err">{error}</span> : hint ? <span className="tiny muted" style={{ fontWeight: 400 }}>{hint}</span> : null}
    </label>
  );
}

// Empty state used across all apps.
export function Empty({ icon = 'info', title, text, action }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 10, padding: '28px 16px' }}>
      <span style={{ width: 64, height: 64, borderRadius: 32, background: 'var(--cream-2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={28} color="var(--muted)" stroke={1.6} /></span>
      <b style={{ font: '700 17px var(--display)' }}>{title}</b>
      {text && <span className="small muted" style={{ maxWidth: 320, lineHeight: 1.5 }}>{text}</span>}
      {action}
    </div>
  );
}

// Simple placeholder QR drawing (deterministic from the text) for stickers and UPI screens.
export function QrArt({ text = 'foodhub', size = 120 }) {
  let h = 0; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cells = [];
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const finder = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
    if (finder) continue;
    h = (h * 1103515245 + 12345) >>> 0;
    if ((h >> 16) & 1) cells.push(<rect key={x + '-' + y} x={x} y={y} width="1" height="1" />);
  }
  const finder = (x, y) => <g key={x + 'f' + y}><rect x={x + .5} y={y + .5} width="6" height="6" fill="none" stroke="#0F3B2C" strokeWidth="1" /><rect x={x + 2} y={y + 2} width="3" height="3" /></g>;
  return (
    <svg width={size} height={size} viewBox="-1 -1 23 23" role="img" aria-label={'QR code for ' + text} style={{ background: '#fff', borderRadius: 8, flex: 'none' }}>
      <g fill="#0F3B2C">{cells}{finder(0, 0)}{finder(14, 0)}{finder(0, 14)}</g>
    </svg>
  );
}

export function downloadCsv(filename, rows) {
  const csv = rows.map(r => r.map(c => {
    const v = String(c ?? '');
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
