import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { Avatar, DateTile, EmptyState, ErrorBox, Icon, ListSkeleton, Modal, PageHeader, Pagination, StatusBadge, confirmDialog, fmtDate, fmtHour, hourRange, toast } from '../ui.jsx'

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
  const [saving, setSaving] = useState(false)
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
    setSaving(true)
    try {
      if (form.id) await api.put(`sessions.php?id=${form.id}`, body)
      else await api.post('sessions.php', body)
      toast(form.id ? 'Session updated' : 'Session created')
      setForm(null)
      setTick((t) => t + 1)
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove(s) {
    const ok = await confirmDialog({
      title: 'Delete this session?',
      message: `${s.site_name} on ${fmtDate(s.session_date)} at ${fmtHour(s.start_hour)} will be removed with all of its counts. This can’t be undone.`,
      confirmLabel: 'Delete session',
      tone: 'danger',
    })
    if (!ok) return
    try { await api.del(`sessions.php?id=${s.id}`); toast('Session deleted'); setTick((t) => t + 1) }
    catch (err) { setError(err.message) }
  }

  const edit = (s) => {
    setFormError('')
    setForm({ id: s.id, site_id: Number(s.site_id), enumerator_id: Number(s.enumerator_id), session_date: s.session_date, start_hour: Number(s.start_hour) })
  }
  const filtered = filters.site_id || filters.date || filters.status

  return (
    <section>
      <PageHeader title="Sessions" subtitle="Schedule one-hour counts and assign each to an enumerator.">
        <button onClick={() => { setFormError(''); setForm({ ...blank }) }}><Icon name="plus" size={17} />New session</button>
      </PageHeader>

      {form && (
        <Modal title={form.id ? 'Edit session' : 'New session'} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <div className="modal-body stack">
              {sites.length === 0 && <p className="notice"><Icon name="info" size={18} />Add a count site first, from the Sites tab.</p>}
              <div className="grid2">
                <label>Count site
                  <select value={form.site_id} required autoFocus onChange={(e) => setForm({ ...form, site_id: e.target.value })}>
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
            </div>
            <div className="modal-actions">
              <button type="button" className="ghost" onClick={() => setForm(null)}>Cancel</button>
              <button disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Create session'}</button>
            </div>
          </form>
        </Modal>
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
        {filtered && (
          <button className="ghost" onClick={() => { setFilters({ site_id: '', date: '', status: '' }); setPage(1) }}><Icon name="x" size={15} />Clear</button>
        )}
        {!loading && <span className="muted small filter-count">{total} {total === 1 ? 'session' : 'sessions'}</span>}
      </div>

      <ErrorBox message={error} />
      {loading ? <ListSkeleton /> : rows.length === 0 ? (
        <EmptyState icon="sessions" title={filtered ? 'No sessions match these filters' : 'No sessions scheduled'}>
          {filtered ? 'Change or clear the filters to see more.' : 'Create a session to assign a count to an enumerator.'}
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
                  <span><Avatar name={s.enumerator_name} size={18} />{s.enumerator_name}</span>
                </div>
              </div>
              <span className="actions">
                <button className="ghost" onClick={() => onOpen(s.id)} aria-label={`Open counts for ${s.site_name}`}><Icon name="results" size={16} /><span className="btn-label">Counts</span></button>
                <button className="ghost" onClick={() => edit(s)} aria-label={`Edit session at ${s.site_name}`}><Icon name="edit" size={16} /><span className="btn-label">Edit</span></button>
                <button className="ghost danger" onClick={() => remove(s)} aria-label={`Delete session at ${s.site_name}`}><Icon name="trash" size={16} /><span className="btn-label">Delete</span></button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={total} per={PER} onPage={setPage} />
    </section>
  )
}
