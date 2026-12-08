import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { ErrorBox, Icon, Skeleton, StatusBadge, VEHICLES, VEHICLE_TYPES, VehicleTile, confirmDialog, fmtDate, hourRange, toast, vehicleColor } from '../ui.jsx'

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
  const isDirty = (t) => (counts[t] ? drafts[t] !== counts[t].quantity : Number(drafts[t]) > 0)
  const anyDirty = VEHICLE_TYPES.some(isDirty)
  const total = VEHICLE_TYPES.reduce((n, t) => n + (counts[t]?.quantity || 0), 0)

  const fail = (message) => { setError(message); toast(message, 'error') }
  const setDraft = (t, v) => setDrafts((d) => ({ ...d, [t]: v }))
  const bump = (t, by) => setDraft(t, Math.max(0, (Number(drafts[t]) || 0) + by))

  async function save(t) {
    const q = Number(drafts[t])
    if (!Number.isInteger(q) || q < 0) return fail('Quantity must be a whole number, 0 or more.')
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
      setDraft(t, q)
      toast(`${VEHICLES[t].label} saved`)
    } catch (e) { fail(e.message) } finally { setBusy('') }
  }

  async function remove(t) {
    const ok = await confirmDialog({
      title: `Remove the ${VEHICLES[t].label.toLowerCase()} count?`,
      message: 'The saved number for this vehicle type will be cleared. You can enter it again afterwards.',
      confirmLabel: 'Remove count',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(t); setError('')
    try { await api.del(`counts.php?id=${counts[t].id}`); await load(); toast(`${VEHICLES[t].label} count removed`) }
    catch (e) { fail(e.message) } finally { setBusy('') }
  }

  async function submit() {
    if (anyDirty) return fail('You have unsaved changes. Save them first, then submit.')
    const ok = await confirmDialog({
      title: 'Submit this session?',
      message: `${total.toLocaleString()} vehicles will be submitted for ${session.site_name}. After submitting you can no longer change its counts.`,
      confirmLabel: 'Submit session',
    })
    if (!ok) return
    setBusy('submit'); setError('')
    try { await api.put(`sessions.php?id=${sessionId}`, { status: 'submitted' }); await load(); toast('Session submitted') }
    catch (e) { fail(e.message) } finally { setBusy('') }
  }

  const back = (
    <button className="ghost back-btn" onClick={onBack}>
      <Icon name="back" size={16} />{user.role === 'survey_head' ? 'Back to sessions' : 'Back to my sessions'}
    </button>
  )

  if (loading) {
    return (
      <section>
        {back}
        <div className="session-hero skeleton-hero"><Skeleton h={28} w="40%" /><Skeleton h={14} w="60%" /></div>
      </section>
    )
  }
  if (!session) return (<section>{back}<ErrorBox message={error} /></section>)

  return (
    <section className="counts-page">
      {back}
      <div className="session-hero">
        <div className="hero-main">
          <div className="hero-title">
            <h1>{session.site_name}</h1>
            <StatusBadge status={session.status} />
          </div>
          <ul className="hero-meta">
            <li><Icon name="calendar" size={16} />{fmtDate(session.session_date)}</li>
            <li><Icon name="clock" size={16} />{hourRange(session.start_hour)}</li>
            <li><Icon name="user" size={16} />{session.enumerator_name}</li>
          </ul>
        </div>
        <div className="hero-total">
          <strong>{total.toLocaleString()}</strong>
          <span>vehicles saved</span>
        </div>
      </div>

      {!editable && (
        <p className="notice">
          <Icon name={session.status === 'submitted' ? 'lock' : 'eye'} size={18} />
          {session.status === 'submitted' ? 'This session was submitted and is locked.' : 'Read only: only the assigned enumerator enters counts.'}
        </p>
      )}
      <ErrorBox message={error} />

      <ul className="list count-list">
        {VEHICLE_TYPES.map((t) => {
          const dirty = isDirty(t)
          const q = counts[t]?.quantity
          const share = total && q ? Math.round((q / total) * 100) : 0
          return (
            <li key={t} className={`count-row${dirty ? ' dirty' : ''}`} style={{ '--c': vehicleColor(t) }}>
              {editable ? (
                <form className="count-form" onSubmit={(e) => { e.preventDefault(); save(t) }}>
                  <div className="vtype">
                    <VehicleTile type={t} />
                    <div>
                      <strong>{VEHICLES[t].label}</strong>
                      <span className={`vstatus${dirty ? ' warn' : ''}`}>{dirty ? 'Unsaved changes' : counts[t] ? 'Saved' : 'Not counted yet'}</span>
                    </div>
                  </div>
                  <div className="counter">
                    <button type="button" className="ghost round" onClick={() => bump(t, -1)} disabled={busy === t} aria-label={`Minus one ${t}`}><Icon name="minus" size={22} /></button>
                    <input type="number" inputMode="numeric" min="0" max="100000" value={drafts[t]} aria-label={`${VEHICLES[t].label} quantity`}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setDraft(t, e.target.value === '' ? '' : Number(e.target.value))} />
                    <button type="button" className="ghost round" onClick={() => bump(t, 1)} disabled={busy === t} aria-label={`Plus one ${t}`}><Icon name="plus" size={22} /></button>
                  </div>
                  <div className="count-actions">
                    <button type="submit" disabled={busy === t || (counts[t] && !dirty)}>
                      {counts[t] ? (dirty ? 'Save' : <>Saved<Icon name="check" size={16} /></>) : 'Save'}
                    </button>
                    {counts[t] && <button type="button" className="ghost danger icon-btn" onClick={() => remove(t)} disabled={busy === t} aria-label={`Remove ${VEHICLES[t].label.toLowerCase()} count`} title="Remove count"><Icon name="trash" size={17} /></button>}
                  </div>
                </form>
              ) : (
                <div className="count-readonly">
                  <div className="vtype">
                    <VehicleTile type={t} />
                    <div>
                      <strong>{VEHICLES[t].label}</strong>
                      <span className="vstatus">{q !== undefined ? `${share}% of total` : 'Not counted'}</span>
                    </div>
                  </div>
                  <div className="ro-bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></div>
                  <strong className="qty">{q !== undefined ? q.toLocaleString() : '—'}</strong>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {editable && (
        <div className="submit-bar">
          <div>
            <strong>{total.toLocaleString()} vehicles saved</strong>
            <span className={anyDirty ? 'warn' : 'muted'}>{anyDirty ? 'You have unsaved changes' : 'Ready to submit when the hour is done'}</span>
          </div>
          <button onClick={submit} disabled={busy === 'submit'}>
            {busy === 'submit' ? 'Submitting…' : 'Submit session'}
          </button>
        </div>
      )}
    </section>
  )
}
