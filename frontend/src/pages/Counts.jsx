import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { ErrorBox, StatusBadge, VEHICLES, VEHICLE_TYPES, fmtDate, hourRange } from '../ui.jsx'

// Counts for one session, one row per vehicle type.
// Enumerator + own + still 'assigned'  -> can add / change / remove counts and submit.
// Everyone else (head, or submitted)   -> read only. The PHP API enforces this as well.
export default function Counts({ sessionId, user, onBack }) {
  const [session, setSession] = useState(null)
  const [counts, setCounts] = useState({})   // vehicle_type -> { id, quantity }
  const [drafts, setDrafts] = useState({})   // vehicle_type -> number being typed
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([
        api.get(`sessions.php?id=${sessionId}`),
        api.get(`counts.php?session_id=${sessionId}`),
      ])
      const map = {}, d = {}
      c.forEach((x) => { map[x.vehicle_type] = { id: x.id, quantity: Number(x.quantity) } })
      VEHICLE_TYPES.forEach((t) => { d[t] = map[t]?.quantity ?? 0 })
      setSession(s); setCounts(map); setDrafts(d); setError('')
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [sessionId])
  useEffect(() => { load() }, [load])

  const editable = user.role === 'enumerator' && session?.status === 'assigned'
  const isDirty = (t) => (counts[t] ? drafts[t] !== counts[t].quantity : false)
  const anyDirty = VEHICLE_TYPES.some(isDirty)
  const total = VEHICLE_TYPES.reduce((n, t) => n + (counts[t]?.quantity || 0), 0)

  const setDraft = (t, v) => setDrafts((d) => ({ ...d, [t]: v }))
  const bump = (t, by) => setDraft(t, Math.max(0, (Number(drafts[t]) || 0) + by))

  async function save(t) {
    const q = Number(drafts[t])
    if (!Number.isInteger(q) || q < 0) return setError('Quantity must be a whole number, 0 or more.')
    setBusy(t); setError('')
    try {
      if (counts[t]) {
        await api.put(`counts.php?id=${counts[t].id}`, { quantity: q })
        setCounts((current) => ({ ...current, [t]: { ...current[t], quantity: q } }))
      } else {
        const result = await api.post('counts.php', { session_id: Number(sessionId), vehicle_type: t, quantity: q })
        if (!Number.isInteger(result.id) || result.id < 1) throw new Error('The saved count could not be confirmed. Refresh this session before editing it again.')
        setCounts((current) => ({ ...current, [t]: { id: result.id, quantity: q } }))
      }
    } catch (e) { setError(e.message) } finally { setBusy('') }
  }

  async function remove(t) {
    if (!confirm(`Remove the ${VEHICLES[t].label.toLowerCase()} count?`)) return
    setBusy(t); setError('')
    try { await api.del(`counts.php?id=${counts[t].id}`); await load() }
    catch (e) { setError(e.message) } finally { setBusy('') }
  }

  async function submit() {
    if (anyDirty) return setError('You have unsaved changes. Save them first, then submit.')
    if (!confirm('Submit this session?\n\nAfter submitting you can no longer change its counts.')) return
    setBusy('submit'); setError('')
    try { await api.put(`sessions.php?id=${sessionId}`, { status: 'submitted' }); await load() }
    catch (e) { setError(e.message) } finally { setBusy('') }
  }

  if (loading) return <p className="muted">Loading…</p>
  if (!session) return (<section><button className="ghost" onClick={onBack}>← Back</button><ErrorBox message={error} /></section>)

  return (
    <section>
      <button className="ghost" onClick={onBack}>← Back</button>
      <div className="card">
        <h2>{session.site_name} <StatusBadge status={session.status} /></h2>
        <p className="muted">{fmtDate(session.session_date)} · {hourRange(session.start_hour)} · {session.enumerator_name}</p>
        <p><strong>{total}</strong> vehicles saved</p>
      </div>

      {!editable && (
        <p className="notice">
          {session.status === 'submitted' ? '🔒 This session was submitted and is locked.' : '👁 Read only: only the assigned enumerator enters counts.'}
        </p>
      )}
      <ErrorBox message={error} />

      <ul className="list">
        {VEHICLE_TYPES.map((t) => (
          <li key={t} className="count-row">
            <div className="vtype">{VEHICLES[t].icon} {VEHICLES[t].label}</div>
            {editable ? (
              <div className="counter">
                <button className="ghost round" onClick={() => bump(t, -1)} disabled={busy === t} aria-label={`Minus one ${t}`}>−</button>
                <input type="number" inputMode="numeric" min="0" max="100000" value={drafts[t]} aria-label={`${VEHICLES[t].label} quantity`}
                  onChange={(e) => setDraft(t, e.target.value === '' ? '' : Number(e.target.value))} />
                <button className="ghost round" onClick={() => bump(t, 1)} disabled={busy === t} aria-label={`Plus one ${t}`}>+</button>
                <button onClick={() => save(t)} disabled={busy === t || (counts[t] && !isDirty(t))}>
                  {counts[t] ? (isDirty(t) ? 'Save' : 'Saved ✓') : 'Save'}
                </button>
                {counts[t] && <button className="ghost danger" onClick={() => remove(t)} disabled={busy === t}>Remove</button>}
              </div>
            ) : (
              <strong className="qty">{counts[t] ? counts[t].quantity : '—'}</strong>
            )}
          </li>
        ))}
      </ul>

      {editable && (
        <button className="wide" onClick={submit} disabled={busy === 'submit'}>
          {busy === 'submit' ? 'Submitting…' : 'Submit session'}
        </button>
      )}
    </section>
  )
}
