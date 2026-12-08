import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { EmptyState, ErrorBox, Icon, PageHeader, Skeleton, VEHICLES, VEHICLE_TYPES, VehicleTile, fmtShortHour, hourRange, vehicleColor } from '../ui.jsx'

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
      <PageHeader title="Results" subtitle="Peak hour and vehicle mix for each site, based on submitted sessions only." />
      <ErrorBox message={error} />
      {!sites && !error && <div className="results"><article className="card"><Skeleton h={22} w="30%" /><div style={{ height: 14 }} /><Skeleton h={160} r={12} /></article></div>}
      {sites && sites.length === 0 && <EmptyState icon="results" title="No sites yet">Results appear here once sites have submitted sessions.</EmptyState>}
      <div className="results">
        {sites?.map((s) => <SiteResult key={s.id} s={s} />)}
      </div>
    </section>
  )
}

function SiteResult({ s }) {
  const hours = Object.entries(s.hour_totals || {}).map(([h, q]) => [Number(h), Number(q)]).sort((a, b) => a[0] - b[0])
  const lookup = new Map(hours)
  const series = []
  if (hours.length) for (let h = hours[0][0]; h <= hours[hours.length - 1][0]; h++) series.push([h, lookup.get(h) || 0])
  const maxHour = Math.max(1, ...series.map(([, q]) => q))
  const peak = Number(s.peak_hour)
  const hasData = s.total_vehicles > 0

  return (
    <article className="card result-card">
      <div className="result-head">
        <h2>{s.name}</h2>
        {hasData && <span className="muted small">{Number(s.total_vehicles).toLocaleString()} vehicles counted</span>}
      </div>
      {!hasData ? (
        <p className="muted">No submitted counts yet for this site.</p>
      ) : (
        <div className="result-body">
          <div className="result-left">
            <div className="stats">
              <div className="stat peak">
                <span className="stat-label"><Icon name="trend" size={16} />Peak hour</span>
                <strong>{hourRange(s.peak_hour)}</strong>
                <span className="small">{Number(s.peak_hour_total).toLocaleString()} vehicles</span>
              </div>
              <div className="stat">
                <span className="stat-label"><Icon name="road" size={16} />Total vehicles</span>
                <strong>{Number(s.total_vehicles).toLocaleString()}</strong>
                <span className="small muted">All submitted hours</span>
              </div>
            </div>

            <h3>Share by vehicle type</h3>
            <div className="stack-bar" role="img" aria-label="Share of vehicles by type">
              {VEHICLE_TYPES.filter((t) => s.vehicle_share_percent[t] > 0).map((t) => (
                <span key={t} style={{ width: `${s.vehicle_share_percent[t]}%`, background: vehicleColor(t) }} title={`${VEHICLES[t].label}: ${s.vehicle_share_percent[t]}%`} />
              ))}
            </div>
            <ul className="legend">
              {VEHICLE_TYPES.map((t) => (
                <li key={t}>
                  <VehicleTile type={t} />
                  <span className="legend-name">{VEHICLES[t].label}</span>
                  <span className="legend-val"><strong>{s.vehicle_share_percent[t]}%</strong> <span className="muted small">({Number(s.vehicle_totals[t]).toLocaleString()})</span></span>
                </li>
              ))}
            </ul>
          </div>

          <div className="result-right">
            <h3>Vehicles per hour</h3>
            <div className="hour-scroll">
              <div className="hour-cols" style={{ '--n': series.length }}>
                {series.map(([h, q]) => (
                  <div key={h} className={`hcol${h === peak ? ' peak' : ''}`} title={`${hourRange(h)}: ${q} vehicles`}>
                    <div className="hbar">
                      <em>{q}</em>
                      <span style={{ '--p': q / maxHour }} />
                    </div>
                    <span className="hlab">{fmtShortHour(h)}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className="muted small chart-note"><i className="legend-dot peak-dot" />Peak hour highlighted</p>
          </div>
        </div>
      )}
    </article>
  )
}
