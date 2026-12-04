import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { ErrorBox, Pagination, StatusBadge, fmtDate, fmtHour, hourRange } from '../ui.jsx'

const PER = 20
const HOURS = Array.from({ length: 24 }, (_, h) => h)
const blank = { id: null, site_id: '', enumerator_id: '', session_date: '', start_hour: 7 }

// Survey head: sessions (date + hour), assigned to an enumerator. Filter + pagination + CRUD.
export default function Sessions({ onOpen }) {
  const [sites, setSites] = useState([])
  const [enums, setEnums] = useState([])
  const [filters, setFilters] = useState({ site_id: '', date: '', status: '' })
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null)
  const [formError, setFormError] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => {
    Promise.all([api.get('sites.php?per_page=50'), api.get('users.php?role=enumerator')])
      .then(([s, u]) => { setSites(s.data); setEnums(u) })
      .catch((e) => setError(e.message))
  }, [])

  useEffect(() => {
    let off = false
    setLoading(true)
    const p = new URLSearchParams({ page, per_page: PER })
    Object.entries(filters).forEach(([k, v]) => v && p.set(k, v))
    api.get(`sessions.php?${p}`)
      .then((r) => {
        if (off) return
        if (r.data.length === 0 && page > 1) return setPage(page - 1)
        setRows(r.data); setTotal(r.total); setError('')
      })
      .catch((e) => !off && setError(e.message))
      .finally(() => !off && setLoading(false))
    return () => { off = true }
  }, [filters, page, tick])

  const setFilter = (k, v) => { setFilters({ ...filters, [k]: v }); setPage(1) }

  async function save(e) {
    e.preventDefault()
    setFormError('')
    const body = {
      site_id: Number(form.site_id),
      enumerator_id: Number(form.enumerator_id),
      session_date: form.session_date,
      start_hour: Number(form.start_hour),
    }
    if (!body.site_id || !body.enumerator_id || !body.session_date) return setFormError('Choose a site, an enumerator and a date.')
    try {
      if (form.id) await api.put(`sessions.php?id=${form.id}`, body)
      else await api.post('sessions.php', body)
      setForm(null)
      setTick((t) => t + 1)
    } catch (err) {
      setFormError(err.message)
    }
  }

  async function remove(s) {
    if (!confirm(`Delete this session at ${s.site_name} (${fmtDate(s.session_date)}, ${fmtHour(s.start_hour)})?\n\nIts counts will be deleted too.`)) return
    try { await api.del(`sessions.php?id=${s.id}`); setTick((t) => t + 1) }
    catch (err) { setError(err.message) }
  }

  const edit = (s) => {
    setFormError('')
    setForm({ id: s.id, site_id: Number(s.site_id), enumerator_id: Number(s.enumerator_id), session_date: s.session_date, start_hour: Number(s.start_hour) })
  }

  return (
    <section className="sessions-page">
      <div className="toolbar">
        <h2>Sessions</h2>
        <button onClick={() => { setFormError(''); setForm({ ...blank }) }}>+ New session</button>
      </div>

      {form && (
        <form onSubmit={save} className="card stack">
          <h3>{form.id ? 'Edit session' : 'New session'}</h3>
          {sites.length === 0 && <p className="muted">Add a count site first (Sites tab).</p>}
          <div className="grid2">
            <label>Count site
              <select value={form.site_id} required onChange={(e) => setForm({ ...form, site_id: e.target.value })}>
                <option value="">Choose…</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label>Assign to enumerator
              <select value={form.enumerator_id} required onChange={(e) => setForm({ ...form, enumerator_id: e.target.value })}>
                <option value="">Choose…</option>
                {enums.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </label>
            <label>Date
              <input type="date" value={form.session_date} required onChange={(e) => setForm({ ...form, session_date: e.target.value })} />
            </label>
            <label>Start hour
              <select value={form.start_hour} onChange={(e) => setForm({ ...form, start_hour: e.target.value })}>
                {HOURS.map((h) => <option key={h} value={h}>{hourRange(h)}</option>)}
              </select>
            </label>
          </div>
          <ErrorBox message={formError} />
          <div className="row">
            <button>Save</button>
            <button type="button" className="ghost" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="filters">
        <select value={filters.site_id} onChange={(e) => setFilter('site_id', e.target.value)} aria-label="Filter by site">
          <option value="">All sites</option>
          {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input type="date" value={filters.date} onChange={(e) => setFilter('date', e.target.value)} aria-label="Filter by date" />
        <select value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Filter by status">
          <option value="">Any status</option>
          <option value="assigned">Assigned</option>
          <option value="submitted">Submitted</option>
        </select>
        {(filters.site_id || filters.date || filters.status) && (
          <button className="ghost" onClick={() => { setFilters({ site_id: '', date: '', status: '' }); setPage(1) }}>Clear</button>
        )}
      </div>

      <ErrorBox message={error} />
      {loading ? <p className="muted">Loading…</p> : (
        <ul className="list">
          {rows.map((s, index) => (
            <li key={s.id} style={{ animationDelay: `${100 + index * 40}ms` }}>
              <div className="grow">
                <strong>{s.site_name}</strong> <StatusBadge status={s.status} />
                <div className="muted small">{fmtDate(s.session_date)} · {hourRange(s.start_hour)}</div>
                <div className="muted small">Enumerator: {s.enumerator_name}</div>
              </div>
              <span className="actions">
                <button className="ghost" onClick={() => onOpen(s.id)}>Counts</button>
                <button className="ghost" onClick={() => edit(s)}>Edit</button>
                <button className="ghost danger" onClick={() => remove(s)}>Delete</button>
              </span>
            </li>
          ))}
          {rows.length === 0 && <li className="muted">No sessions found.</li>}
        </ul>
      )}
      <Pagination page={page} total={total} per={PER} onPage={setPage} />
    </section>
  )
}
