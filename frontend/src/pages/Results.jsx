import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { ErrorBox, VEHICLES, VEHICLE_TYPES, fmtHour, hourRange } from '../ui.jsx'

// Survey head: KEY FEATURE. Peak hour + share of each vehicle type per site.
// All numbers are computed by PHP (api/results.php) from submitted sessions only; React just shows them.
export default function Results() {
  const [sites, setSites] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('results.php').then(setSites).catch((e) => setError(e.message))
  }, [])

  return (
    <section>
      <div className="toolbar"><h2>Results</h2></div>
      <p className="muted">Based on submitted sessions only.</p>
      <ErrorBox message={error} />
      {!sites && !error && <p className="muted">Loading…</p>}
      {sites && sites.length === 0 && <p className="muted">No sites yet.</p>}
      <div className="results">
        {sites?.map((s) => <SiteResult key={s.id} s={s} />)}
      </div>
    </section>
  )
}

function SiteResult({ s }) {
  const hours = Object.entries(s.hour_totals || {}).map(([h, q]) => [Number(h), Number(q)]).sort((a, b) => a[0] - b[0])
  const maxHour = Math.max(1, ...hours.map(([, q]) => q))
  const hasData = s.total_vehicles > 0

  return (
    <article className="card">
      <h3>{s.name}</h3>
      {!hasData ? (
        <p className="muted">No submitted counts yet for this site.</p>
      ) : (
        <>
          <div className="stats">
            <div className="stat peak">
              <span className="muted small">Peak hour</span>
              <strong>{hourRange(s.peak_hour)}</strong>
              <span className="small">{s.peak_hour_total} vehicles</span>
            </div>
            <div className="stat">
              <span className="muted small">Total vehicles</span>
              <strong>{s.total_vehicles}</strong>
            </div>
          </div>

          <h4>Share by vehicle type</h4>
          {VEHICLE_TYPES.map((t) => (
            <div className="bar-row" key={t}>
              <span className="bar-label">{VEHICLES[t].icon} {VEHICLES[t].label}</span>
              <div className="bar"><div className="fill" style={{ width: `${s.vehicle_share_percent[t]}%` }} /></div>
              <span className="bar-val">{s.vehicle_share_percent[t]}% <span className="muted small">({s.vehicle_totals[t]})</span></span>
            </div>
          ))}

          <h4>Vehicles per hour</h4>
          {hours.map(([h, q]) => (
            <div className="bar-row" key={h}>
              <span className="bar-label">{fmtHour(h)}{h === Number(s.peak_hour) ? ' ★' : ''}</span>
              <div className="bar"><div className={`fill ${h === Number(s.peak_hour) ? 'hot' : ''}`} style={{ width: `${(q / maxHour) * 100}%` }} /></div>
              <span className="bar-val">{q}</span>
            </div>
          ))}
        </>
      )}
    </article>
  )
}
