// Small shared helpers used by every page.

export const VEHICLES = {
  tricycle: { label: 'Tricycles', icon: '🛺' },
  jeepney: { label: 'Jeepneys', icon: '🚌' },
  car: { label: 'Cars', icon: '🚗' },
  truck: { label: 'Trucks', icon: '🚚' },
  motorcycle: { label: 'Motorcycles', icon: '🏍️' },
}
export const VEHICLE_TYPES = Object.keys(VEHICLES)

export function fmtHour(h) {
  const n = ((Number(h) % 24) + 24) % 24
  const x = n % 12 === 0 ? 12 : n % 12
  return `${x}:00 ${n < 12 ? 'AM' : 'PM'}`
}
export const hourRange = (h) => `${fmtHour(h)} – ${fmtHour(Number(h) + 1)}`

export function fmtDate(d) {
  const x = new Date(`${d}T00:00:00`)
  return isNaN(x) ? d : x.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })
}

export function StatusBadge({ status }) {
  return <span className={`badge ${status}`}>{status === 'submitted' ? 'Submitted' : 'Assigned'}</span>
}

export function ErrorBox({ message }) {
  return message ? <p className="error" role="alert">⚠ {message}</p> : null
}

// Pagination only appears once there is more than one page (PER = 20 in the pages).
export function Pagination({ page, total, per, onPage }) {
  const pages = Math.max(1, Math.ceil(total / per))
  if (total <= per) return null
  return (
    <nav className="pager" aria-label="Pagination">
      <button className="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>← Prev</button>
      <span className="muted">Page {page} of {pages} · {total} records</span>
      <button className="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next →</button>
    </nav>
  )
}
