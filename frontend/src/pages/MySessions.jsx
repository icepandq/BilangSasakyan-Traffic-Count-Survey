import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { DateTile, EmptyState, ErrorBox, Icon, ListSkeleton, PageHeader, Pagination, Segmented, StatusBadge, hourRange, fmtDate } from '../ui.jsx'

const PER = 20
const STATUS = [
  { value: '', label: 'All' },
  { value: 'assigned', label: 'To do' },
  { value: 'submitted', label: 'Submitted' },
]

// Enumerator: only the sessions assigned to me (the API enforces this too).
export default function MySessions({ user, onOpen }) {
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

  const first = (user?.name || '').split(' ')[0]
  const filtered = status || date

  return (
    <section>
      <PageHeader title={first ? `Hi, ${first}` : 'My sessions'} subtitle="Open a session and tally vehicles as they pass. Submit when the hour is done." />
      <div className="filters">
        <Segmented label="Filter by status" value={status} options={STATUS} onChange={(v) => { setStatus(v); setPage(1) }} />
        <input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1) }} aria-label="Filter by date" />
        {date && <button className="ghost" onClick={() => { setDate(''); setPage(1) }}><Icon name="x" size={15} />Clear date</button>}
      </div>

      <ErrorBox message={error} />
      {loading ? <ListSkeleton rows={3} /> : rows.length === 0 ? (
        <EmptyState icon="mine" title={filtered ? 'No sessions match these filters' : 'Nothing assigned yet'}>
          {filtered ? 'Change the status or date to see more.' : 'When the survey head assigns you a session, it will appear here.'}
        </EmptyState>
      ) : (
        <ul className="list">
          {rows.map((s) => (
            <li key={s.id}>
              <DateTile date={s.session_date} />
              <div className="grow">
                <strong>{s.site_name}</strong> <StatusBadge status={s.status} />
                <div className="meta-line muted small">
                  <span><Icon name="calendar" size={14} />{fmtDate(s.session_date)}</span>
                  <span><Icon name="clock" size={14} />{hourRange(s.start_hour)}</span>
                </div>
              </div>
              <span className="actions">
                <button className={s.status === 'assigned' ? '' : 'ghost'} onClick={() => onOpen(s.id)}>
                  {s.status === 'assigned' ? 'Enter counts' : 'View'}<Icon name="next" size={16} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={total} per={PER} onPage={setPage} />
    </section>
  )
}
