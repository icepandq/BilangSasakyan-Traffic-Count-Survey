// Shared helpers and small components used by every page.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/* ---------- data ---------- */

export const VEHICLES = {
  tricycle: { label: 'Tricycles', icon: '🛺' },
  jeepney: { label: 'Jeepneys', icon: '🚌' },
  car: { label: 'Cars', icon: '🚗' },
  truck: { label: 'Trucks', icon: '🚚' },
  motorcycle: { label: 'Motorcycles', icon: '🏍️' },
}
export const VEHICLE_TYPES = Object.keys(VEHICLES)
export const vehicleColor = (t) => `var(--v-${t})`

/* ---------- formatting ---------- */

export function fmtHour(h) {
  const n = ((Number(h) % 24) + 24) % 24
  const x = n % 12 === 0 ? 12 : n % 12
  return `${x}:00 ${n < 12 ? 'AM' : 'PM'}`
}
export const hourRange = (h) => `${fmtHour(h)} – ${fmtHour(Number(h) + 1)}`
export function fmtShortHour(h) {
  const n = ((Number(h) % 24) + 24) % 24
  return `${n % 12 === 0 ? 12 : n % 12} ${n < 12 ? 'AM' : 'PM'}`
}

export function fmtDate(d) {
  const x = new Date(`${d}T00:00:00`)
  return isNaN(x) ? d : x.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })
}

/* ---------- icons ---------- */

const PATHS = {
  overview: <><rect x="3" y="3" width="7" height="9" rx="1.8" /><rect x="14" y="3" width="7" height="5" rx="1.8" /><rect x="14" y="12" width="7" height="9" rx="1.8" /><rect x="3" y="16" width="7" height="5" rx="1.8" /></>,
  sites: <><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  sessions: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  results: <path d="M5 20v-6M12 20V5M19 20v-10" />,
  mine: <><rect x="6" y="4" width="12" height="17" rx="2.5" /><path d="M9 4h6v2.5H9zM9 12h6M9 16h4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.3 4.2M6.6 6.6A16.6 16.6 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.4-1" />,
  logout: <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  alert: <><path d="M12 3.5l9.5 16.5h-19L12 3.5z" /><path d="M12 10v4.5M12 17.5v.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  trend: <path d="M3 17l6-6 4 4 8-9M15 6h6v6" />,
  road: <path d="M7 3L4 21M17 3l3 18M12 4v3M12 11v3M12 18v3" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  flag: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
}

export function Icon({ name, size = 18 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  )
}

export function BrandMark({ size = 34 }) {
  return (
    <svg className="brand-mark" viewBox="0 0 34 34" width={size} height={size} aria-hidden="true">
      <rect width="34" height="34" rx="10" fill="#1f4fd1" />
      <path d="M11 6L7 28M23 6l4 22" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".9" />
      <path d="M17 8v4M17 15v4M17 22v4" stroke="#f2b01e" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

/* ---------- small display components ---------- */

export function Avatar({ name = '', size = 28 }) {
  const hue = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7)
  return (
    <span className="avatar" style={{ '--h': hue, '--s': `${size}px` }} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || 'U'}
    </span>
  )
}

export function StatusBadge({ status }) {
  return <span className={`badge ${status}`}><i />{status === 'submitted' ? 'Submitted' : 'Assigned'}</span>
}

export function ErrorBox({ message }) {
  return message ? <p className="error" role="alert"><Icon name="alert" size={16} />{message}</p> : null
}

export function DateTile({ date }) {
  const x = new Date(`${date}T00:00:00`)
  if (isNaN(x)) return null
  return (
    <span className="date-tile" aria-hidden="true">
      <span>{x.toLocaleDateString(undefined, { month: 'short' })}</span>
      <strong>{x.getDate()}</strong>
    </span>
  )
}

export function VehicleTile({ type }) {
  return <span className="tile vt" style={{ '--c': vehicleColor(type) }} aria-hidden="true">{VEHICLES[type].icon}</span>
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  )
}

export function EmptyState({ icon = 'info', title, children }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} size={24} /></span>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  )
}

export function Skeleton({ h = 16, w = '100%', r = 8 }) {
  return <span className="skeleton" style={{ height: h, width: w, borderRadius: r }} />
}

export function ListSkeleton({ rows = 4 }) {
  return (
    <ul className="list" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i}>
          <Skeleton h={42} w={42} r={12} />
          <div className="grow" style={{ display: 'grid', gap: 8 }}>
            <Skeleton h={14} w="42%" />
            <Skeleton h={11} w="64%" />
          </div>
        </li>
      ))}
    </ul>
  )
}

// Horizontal bar used by Overview and Results.
export function BarRow({ label, value, pct, color, hot, title }) {
  const width = `${Math.max(0, Math.min(100, Number(pct) || 0))}%`
  return (
    <div className="bar-row">
      <span className="bar-label" title={title}>{label}</span>
      <div className="bar" aria-hidden="true">
        <span className={hot ? 'hot' : ''} style={color ? { width, background: color } : { width }} />
      </div>
      <span className="bar-val">{value}</span>
    </div>
  )
}

export function Segmented({ value, options, onChange, label }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className={value === o.value ? 'active' : ''} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// Pagination only appears once there is more than one page (PER = 20 in the pages).
export function Pagination({ page, total, per, onPage }) {
  const pages = Math.max(1, Math.ceil(total / per))
  if (total <= per) return null
  return (
    <nav className="pager" aria-label="Pagination">
      <button className="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}><Icon name="back" size={16} />Prev</button>
      <span className="muted">Page {page} of {pages} <span className="pager-total">({total} records)</span></span>
      <button className="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next<Icon name="next" size={16} /></button>
    </nav>
  )
}

/* ---------- modal, confirm dialog, toasts ---------- */

export function Modal({ title, onClose, children }) {
  const box = useRef(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })

  useEffect(() => {
    const previous = document.activeElement
    document.body.classList.add('no-scroll')
    const onKey = (e) => {
      if (e.key === 'Escape') close.current()
      if (e.key === 'Tab' && box.current) {
        const f = box.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)')
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    if (box.current && !box.current.contains(document.activeElement)) box.current.querySelector('input, select, button')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('no-scroll')
      previous?.focus?.()
    }
  }, [])

  return createPortal(
    <div className="backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close.current() }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="ghost icon-btn" aria-label="Close" onClick={() => close.current()}><Icon name="x" size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

let confirmHandler = null
// Replacement for window.confirm: await confirmDialog({ title, message, confirmLabel, tone })
export function confirmDialog(options) {
  return new Promise((resolve) => {
    if (!confirmHandler) return resolve(window.confirm(options.message || options.title))
    confirmHandler({ ...options, resolve })
  })
}

export function DialogHost() {
  const [state, setState] = useState(null)
  useEffect(() => {
    confirmHandler = setState
    return () => { confirmHandler = null }
  }, [])
  if (!state) return null
  const done = (answer) => { state.resolve(answer); setState(null) }
  return (
    <Modal title={state.title} onClose={() => done(false)}>
      <div className="modal-body">
        <p className="confirm-text">{state.message}</p>
      </div>
      <div className="modal-actions">
        <button type="button" className="ghost" onClick={() => done(false)}>Cancel</button>
        <button type="button" className={state.tone === 'danger' ? 'solid-danger' : ''} onClick={() => done(true)}>{state.confirmLabel || 'Confirm'}</button>
      </div>
    </Modal>
  )
}

let toastHandler = null
export function toast(message, type = 'success') {
  toastHandler?.({ id: Date.now() + Math.random(), message, type })
}

export function ToastHost() {
  const [items, setItems] = useState([])
  useEffect(() => {
    toastHandler = (t) => {
      setItems((list) => [...list.slice(-2), t])
      setTimeout(() => setItems((list) => list.filter((i) => i.id !== t.id)), t.type === 'error' ? 6000 : 3200)
    }
    return () => { toastHandler = null }
  }, [])
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          <Icon name={t.type === 'error' ? 'alert' : 'check'} size={18} />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  )
}

/* ---------- theme ---------- */

export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'light')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('theme', theme) } catch { /* storage unavailable */ }
  }, [theme])
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))]
}
