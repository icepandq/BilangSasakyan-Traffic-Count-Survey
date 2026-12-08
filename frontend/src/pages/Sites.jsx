import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { EmptyState, ErrorBox, Icon, ListSkeleton, Modal, PageHeader, Pagination, confirmDialog, toast } from '../ui.jsx'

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
  const [saving, setSaving] = useState(false)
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
    setSaving(true)
    const body = { name: form.name, location_description: form.location_description }
    try {
      if (form.id) await api.put(`sites.php?id=${form.id}`, body)
      else await api.post('sites.php', body)
      toast(form.id ? 'Site updated' : 'Site created')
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
      title: 'Delete this site?',
      message: `“${s.name}” will be removed together with its sessions and counts. This can’t be undone.`,
      confirmLabel: 'Delete site',
      tone: 'danger',
    })
    if (!ok) return
    try { await api.del(`sites.php?id=${s.id}`); toast('Site deleted'); setTick((t) => t + 1) }
    catch (err) { setError(err.message) }
  }

  const openForm = (site) => { setFormError(''); setForm(site ? { id: site.id, name: site.name, location_description: site.location_description || '' } : { id: null, name: '', location_description: '' }) }

  return (
    <section>
      <PageHeader title="Count sites" subtitle="The intersections and road segments where vehicles are counted.">
        <button onClick={() => openForm(null)}><Icon name="plus" size={17} />New site</button>
      </PageHeader>

      {form && (
        <Modal title={form.id ? 'Edit site' : 'New site'} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <div className="modal-body stack">
              <label>Name
                <input value={form.name} maxLength={120} required autoFocus onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Rizal-Mabini Corner" />
              </label>
              <label>Location description
                <input value={form.location_description} maxLength={255} onChange={(e) => setForm({ ...form, location_description: e.target.value })} placeholder="e.g. Four-way intersection beside the public market" />
              </label>
              <ErrorBox message={formError} />
            </div>
            <div className="modal-actions">
              <button type="button" className="ghost" onClick={() => setForm(null)}>Cancel</button>
              <button disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Create site'}</button>
            </div>
          </form>
        </Modal>
      )}

      <div className="filters">
        <label className="search-box">
          <Icon name="search" size={18} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or location" aria-label="Search sites" />
        </label>
        {!loading && <span className="muted small filter-count">{total} {total === 1 ? 'site' : 'sites'}</span>}
      </div>
      <ErrorBox message={error} />

      {loading ? <ListSkeleton /> : rows.length === 0 ? (
        <EmptyState icon="sites" title={dq ? 'No sites match your search' : 'No count sites yet'}>
          {dq ? 'Try a different name or clear the search.' : 'Create your first site, then schedule sessions for it.'}
        </EmptyState>
      ) : (
        <ul className="list">
          {rows.map((s) => (
            <li key={s.id}>
              <span className="tile" aria-hidden="true"><Icon name="sites" size={20} /></span>
              <div className="grow">
                <strong>{s.name}</strong>
                <div className="muted small">{s.location_description || 'No description'}</div>
              </div>
              <span className="actions">
                <button className="ghost" onClick={() => openForm(s)} aria-label={`Edit ${s.name}`}><Icon name="edit" size={16} /><span className="btn-label">Edit</span></button>
                <button className="ghost danger" onClick={() => remove(s)} aria-label={`Delete ${s.name}`}><Icon name="trash" size={16} /><span className="btn-label">Delete</span></button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={total} per={PER} onPage={setPage} />
    </section>
  )
}
