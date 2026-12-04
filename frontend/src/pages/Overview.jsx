import { useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'
import { ErrorBox, StatusBadge, VEHICLES, VEHICLE_TYPES, fmtDate, fmtHour, hourRange } from '../ui.jsx'

const RANGES = [
  { value: 'all', label: 'All time' },
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
]

function localDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function rangeParams(range) {
  if (range === 'all') return {}
  const to = new Date()
  const from = new Date(to.getFullYear(), to.getMonth(), to.getDate() - Number(range) + 1)
  return { from_date: localDate(from), to_date: localDate(to) }
}

function query(path, params) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => search.set(key, String(value)))
  const queryString = search.toString()
  return queryString ? `${path}?${queryString}` : path
}

export default function Overview() {
  const [range, setRange] = useState('all')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const dates = rangeParams(range)
    const onePage = { ...dates, page: 1, per_page: 1 }
    setLoading(true)
    setData(null)
    setError('')

    Promise.all([
      api.get(query('sites.php', { page: 1, per_page: 1 })),
      api.get(query('sessions.php', onePage)),
      api.get(query('sessions.php', { ...onePage, status: 'submitted' })),
      api.get(query('sessions.php', { ...dates, page: 1, per_page: 5 })),
      api.get(query('results.php', dates)),
    ])
      .then(([siteSummary, sessionSummary, submittedSummary, recentSummary, siteResults]) => {
        if (!active) return
        setData({
          siteCount: Number(siteSummary.total) || 0,
          sessionCount: Number(sessionSummary.total) || 0,
          submittedCount: Number(submittedSummary.total) || 0,
          recent: recentSummary.data,
          sites: siteResults,
        })
      })
      .catch((loadError) => {
        if (active) setError(loadError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [range])

  const summary = useMemo(() => {
    if (!data) return null
    const vehicleTotals = Object.fromEntries(VEHICLE_TYPES.map((type) => [type, 0]))
    const hourTotals = {}
    data.sites.forEach((site) => {
      VEHICLE_TYPES.forEach((type) => { vehicleTotals[type] += Number(site.vehicle_totals[type]) || 0 })
      Object.entries(site.hour_totals || {}).forEach(([hour, quantity]) => {
        hourTotals[hour] = (hourTotals[hour] || 0) + Number(quantity)
      })
    })
    const totalVehicles = Object.values(vehicleTotals).reduce((sum, quantity) => sum + quantity, 0)
    const submittedCount = Math.min(data.sessionCount, data.submittedCount)
    const completion = data.sessionCount ? Math.round((submittedCount / data.sessionCount) * 100) : 0
    const sitesByVolume = [...data.sites]
      .filter((site) => site.total_vehicles > 0)
      .sort((left, right) => right.total_vehicles - left.total_vehicles)
      .slice(0, 5)
    const hoursByVolume = Object.entries(hourTotals)
      .map(([hour, quantity]) => [Number(hour), quantity])
      .filter(([, quantity]) => quantity > 0)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 6)
    return {
      vehicleTotals,
      totalVehicles,
      submittedCount,
      assignedCount: data.sessionCount - submittedCount,
      completion,
      sitesByVolume,
      hoursByVolume,
      maxSite: Math.max(1, ...sitesByVolume.map((site) => Number(site.total_vehicles))),
      maxHour: Math.max(1, ...hoursByVolume.map(([, quantity]) => quantity)),
    }
  }, [data])

  return (
    <section className="overview-page">
      <div className="toolbar overview-toolbar">
        <div className="overview-title">
          <p className="overview-eyebrow">TRAFFIC SURVEY</p>
          <h2>Overview</h2>
        </div>
        <div className="overview-range-group" role="group" aria-label="Filter dashboard date range">
          {RANGES.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`overview-range${range === item.value ? ' active' : ''}`}
              aria-pressed={range === item.value}
              onClick={() => setRange(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <p className="overview-intro muted">Survey activity and submitted traffic counts across all count sites.</p>

      <ErrorBox message={error} />
      {loading && <p className="muted overview-loading" role="status">Loading overview…</p>}
      {!loading && summary && (
        <>
          <div className="overview-kpis">
            <article className="card overview-kpi">
              <span className="overview-kpi-label">Count sites</span>
              <strong>{data.siteCount}</strong>
              <span className="muted small">Across the project</span>
            </article>
            <article className="card overview-kpi">
              <span className="overview-kpi-label">Sessions</span>
              <strong>{data.sessionCount}</strong>
              <span className="muted small">{summary.assignedCount} assigned · {summary.submittedCount} submitted</span>
            </article>
            <article className="card overview-kpi overview-kpi-highlight">
              <span className="overview-kpi-label">Completion rate</span>
              <strong>{summary.completion}%</strong>
              <span className="muted small">{summary.submittedCount} submitted sessions</span>
            </article>
            <article className="card overview-kpi">
              <span className="overview-kpi-label">Vehicles counted</span>
              <strong>{summary.totalVehicles.toLocaleString()}</strong>
              <span className="muted small">Submitted sessions only</span>
            </article>
          </div>

          <div className="overview-grid">
            <div className="overview-column">
              <article className="card overview-panel">
                <div className="overview-panel-heading">
                  <div>
                    <h3>Session progress</h3>
                    <p className="muted small">Submitted versus assigned in this period</p>
                  </div>
                  <strong className="overview-progress-value">{summary.completion}%</strong>
                </div>
                <div
                  className="overview-progress-track"
                  role="progressbar"
                  aria-label="Session completion"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-valuenow={summary.completion}>
                  <span style={{ width: `${summary.completion}%` }} />
                </div>
                <div className="overview-progress-legend">
                  <span><i className="legend-dot submitted" />{summary.submittedCount} submitted</span>
                  <span><i className="legend-dot assigned" />{summary.assignedCount} assigned</span>
                </div>
              </article>

              <article className="card overview-panel">
                <div className="overview-panel-heading">
                  <div>
                    <h3>Vehicles by type</h3>
                    <p className="muted small">Share of {summary.totalVehicles.toLocaleString()} submitted counts</p>
                  </div>
                </div>
                {summary.totalVehicles > 0 ? VEHICLE_TYPES.map((type) => {
                  const quantity = summary.vehicleTotals[type]
                  const share = Math.round((quantity / summary.totalVehicles) * 1000) / 10
                  return (
                    <div className="overview-bar-row" key={type}>
                      <div className="overview-bar-label">
                        <span>{VEHICLES[type].icon} {VEHICLES[type].label}</span>
                        <strong>{share}% <span className="muted">({quantity.toLocaleString()})</span></strong>
                      </div>
                      <div className="overview-bar-track" aria-hidden="true">
                        <span style={{ width: `${share}%` }} />
                      </div>
                    </div>
                  )
                }) : <p className="overview-empty muted">No submitted counts in this period.</p>}
              </article>
            </div>

            <div className="overview-column">
              <article className="card overview-panel">
                <div className="overview-panel-heading">
                  <div>
                    <h3>Busiest hours</h3>
                    <p className="muted small">Vehicles counted by session start hour</p>
                  </div>
                </div>
                {summary.hoursByVolume.length > 0 ? summary.hoursByVolume.map(([hour, quantity]) => (
                  <div className="overview-bar-row" key={hour}>
                    <div className="overview-bar-label">
                      <span>{fmtHour(hour)}</span>
                      <strong>{quantity.toLocaleString()}</strong>
                    </div>
                    <div className="overview-bar-track" aria-hidden="true">
                      <span style={{ width: `${(quantity / summary.maxHour) * 100}%` }} />
                    </div>
                  </div>
                )) : <p className="overview-empty muted">No hourly data in this period.</p>}
              </article>

              <article className="card overview-panel">
                <div className="overview-panel-heading">
                  <div>
                    <h3>Top count sites</h3>
                    <p className="muted small">Ranked by submitted vehicle volume</p>
                  </div>
                </div>
                {summary.sitesByVolume.length > 0 ? summary.sitesByVolume.map((site) => (
                  <div className="overview-bar-row" key={site.id}>
                    <div className="overview-bar-label">
                      <span className="overview-site-label" title={site.name}>{site.name}</span>
                      <strong>{Number(site.total_vehicles).toLocaleString()}</strong>
                    </div>
                    <div className="overview-bar-track" aria-hidden="true">
                      <span style={{ width: `${(site.total_vehicles / summary.maxSite) * 100}%` }} />
                    </div>
                  </div>
                )) : <p className="overview-empty muted">No submitted counts in this period.</p>}
              </article>
            </div>
          </div>

          <article className="card overview-activity">
            <div className="overview-panel-heading">
              <div>
                <h3>Recent sessions</h3>
                <p className="muted small">Latest activity in the selected date range</p>
              </div>
            </div>
            <div className="overview-table-wrap">
              <table className="overview-table">
                <thead>
                  <tr><th scope="col">Count site</th><th scope="col">Date &amp; time</th><th className="overview-enumerator" scope="col">Enumerator</th><th scope="col">Status</th></tr>
                </thead>
                <tbody>
                  {data.recent.map((session) => (
                    <tr key={session.id}>
                      <td><strong>{session.site_name}</strong></td>
                      <td>{fmtDate(session.session_date)} · {hourRange(session.start_hour)}</td>
                      <td className="overview-enumerator">{session.enumerator_name}</td>
                      <td><StatusBadge status={session.status} /></td>
                    </tr>
                  ))}
                  {data.recent.length === 0 && (
                    <tr><td className="overview-table-empty muted" colSpan="4">No sessions in this date range.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>
        </>
      )}
    </section>
  )
}
