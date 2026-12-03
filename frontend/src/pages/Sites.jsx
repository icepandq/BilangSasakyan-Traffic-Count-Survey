import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { ErrorBox, Pagination } from '../ui.jsx'

const PER = 20

// Survey head: count sites (search + pagination + create / edit / delete)
export default function Sites() {
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null) // { id, name, location_description }
  const [formError, setFormError] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => { setDq(q); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    let off = false
    setLoading(true)
    api.get(`sites.php?q=${encodeURIComponent(dq)}&page=${page}&per_page=${PER}`)
      .then((r) => {
        if (off) return
        if (r.data.length === 0 && page > 1) return setPage(page - 1)
        setRows(r.data); setTotal(r.total); setError('')
      })
      .catch((e) => !off && setError(e.message))
      .finally(() => !off && setLoading(false))
    return () => { off = true }
  }, [dq, page, tick])

  async function save(e) {
    e.preventDefault()
    setFormError('')
    const body = { name: form.name, location_description: form.location_description }
    try {
      if (form.id) await api.put(`sites.php?id=${form.id}`, body)
      else await api.post('sites.php', body)
      setForm(null)
      setTick((t) => t + 1)
    } catch (err) {
      setFormError(err.message)
    }
  }

  async function remove(s) {
    if (!confirm(`Delete "${s.name}"?\n\nIts sessions and counts will be deleted too.`)) return
    try { await api.del(`sites.php?id=${s.id}`); setTick((t) => t + 1) }
    catch (err) { setError(err.message) }
  }

  return (
    <section>
      <div className="toolbar">
        <h2>Count sites</h2>
        <button onClick={() => { setFormError(''); setForm({ id: null, name: '', location_description: '' }) }}>+ New site</button>
      </div>

      {form && (
        <form onSubmit={save} className="card stack">
          <h3>{form.id ? 'Edit site' : 'New site'}</h3>
          <label>Name
            <input value={form.name} maxLength={120} required autoFocus onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Rizal-Mabini Corner" />
          </label>
          <label>Location description
            <input value={form.location_description} maxLength={255} onChange={(e) => setForm({ ...form, location_description: e.target.value })} placeholder="e.g. Four-way intersection beside the public market" />
          </label>
          <ErrorBox message={formError} />
          <div className="row">
            <button>Save</button>
            <button type="button" className="ghost" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sites by name or location…" />
      <ErrorBox message={error} />

      {loading ? <p className="muted">Loading…</p> : (
        <ul className="list">
          {rows.map((s) => (
            <li key={s.id}>
              <div className="grow">
                <strong>{s.name}</strong>
                <div className="muted small">{s.location_description || 'No description'}</div>
              </div>
              <span className="actions">
                <button className="ghost" onClick={() => { setFormError(''); setForm({ id: s.id, name: s.name, location_description: s.location_description || '' }) }}>Edit</button>
                <button className="ghost danger" onClick={() => remove(s)}>Delete</button>
              </span>
            </li>
          ))}
          {rows.length === 0 && <li className="muted">No sites found.</li>}
        </ul>
      )}
      <Pagination page={page} total={total} per={PER} onPage={setPage} />
    </section>
  )
}
