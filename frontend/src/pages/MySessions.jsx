import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { ErrorBox, Pagination, StatusBadge, fmtDate, hourRange } from '../ui.jsx'

const PER = 20

// Enumerator: only the sessions assigned to me (the API enforces this too).
export default function MySessions({ onOpen }) {
  const [status, setStatus] = useState('')
  const [date, setDate] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let off = false
    setLoading(true)
    const p = new URLSearchParams({ page, per_page: PER })
    if (status) p.set('status', status)
    if (date) p.set('date', date)
    api.get(`sessions.php?${p}`)
      .then((r) => { if (!off) { setRows(r.data); setTotal(r.total); setError('') } })
      .catch((e) => !off && setError(e.message))
      .finally(() => !off && setLoading(false))
    return () => { off = true }
  }, [status, date, page])

  return (
    <section>
      <div className="toolbar"><h2>My sessions</h2></div>
      <div className="filters">
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} aria-label="Filter by status">
          <option value="">Any status</option>
          <option value="assigned">To do (assigned)</option>
          <option value="submitted">Submitted</option>
        </select>
        <input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1) }} aria-label="Filter by date" />
        {(status || date) && <button className="ghost" onClick={() => { setStatus(''); setDate(''); setPage(1) }}>Clear</button>}
      </div>

      <ErrorBox message={error} />
      {loading ? <p className="muted">Loading…</p> : (
        <ul className="list">
          {rows.map((s) => (
            <li key={s.id}>
              <div className="grow">
                <strong>{s.site_name}</strong> <StatusBadge status={s.status} />
                <div className="muted small">{fmtDate(s.session_date)} · {hourRange(s.start_hour)}</div>
              </div>
              <button onClick={() => onOpen(s.id)}>{s.status === 'assigned' ? 'Enter counts' : 'View'}</button>
            </li>
          ))}
          {rows.length === 0 && <li className="muted">No sessions assigned to you yet.</li>}
        </ul>
      )}
      <Pagination page={page} total={total} per={PER} onPage={setPage} />
    </section>
  )
}
