import { useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'
import { Avatar, BarRow, EmptyState, ErrorBox, Icon, PageHeader, Segmented, Skeleton, StatusBadge, VEHICLES, VEHICLE_TYPES, VehicleTile, fmtDate, fmtHour, hourRange, vehicleColor } from '../ui.jsx'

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
      VEHICLE_TYPES.forEach((type) => { vehicleTotals[type] += Number(site.vehicle_totals?.[type]) || 0 })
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

  const C = 2 * Math.PI * 42

  return (
    <section>
      <PageHeader title="Overview" subtitle="Survey activity and submitted traffic counts across all count sites.">
        <Segmented label="Filter dashboard date range" value={range} options={RANGES} onChange={setRange} />
      </PageHeader>

      <ErrorBox message={error} />
      {loading && (
        <div role="status" aria-label="Loading overview">
          <div className="kpis">{[0, 1, 2, 3].map((i) => <article className="card kpi" key={i}><Skeleton h={14} w="50%" /><Skeleton h={34} w="40%" r={10} /><Skeleton h={11} w="70%" /></article>)}</div>
          <div className="grid-2"><article className="card"><Skeleton h={180} r={12} /></article><article className="card"><Skeleton h={180} r={12} /></article></div>
        </div>
      )}
      {!loading && summary && (
        <>
          <div className="kpis">
            <article className="card kpi">
              <span className="tile" aria-hidden="true"><Icon name="sites" size={20} /></span>
              <span className="kpi-label">Count sites</span>
              <strong>{data.siteCount}</strong>
              <span className="muted small">Across the project</span>
            </article>
            <article className="card kpi">
              <span className="tile" aria-hidden="true"><Icon name="sessions" size={20} /></span>
              <span className="kpi-label">Sessions</span>
              <strong>{data.sessionCount}</strong>
              <span className="muted small">{summary.assignedCount} assigned, {summary.submittedCount} submitted</span>
            </article>
            <article className="card kpi kpi-green">
              <span className="tile" aria-hidden="true"><Icon name="check" size={20} /></span>
              <span className="kpi-label">Completion rate</span>
              <strong>{summary.completion}%</strong>
              <span className="muted small">{summary.submittedCount} sessions submitted</span>
            </article>
            <article className="card kpi kpi-amber">
              <span className="tile" aria-hidden="true"><Icon name="road" size={20} /></span>
              <span className="kpi-label">Vehicles counted</span>
              <strong>{summary.totalVehicles.toLocaleString()}</strong>
              <span className="muted small">Submitted sessions only</span>
            </article>
          </div>

          <div className="grid-2">
            <article className="card panel">
              <div className="panel-head">
                <h2>Vehicle mix</h2>
                <p className="muted small">Share of {summary.totalVehicles.toLocaleString()} submitted counts</p>
              </div>
              {summary.totalVehicles > 0 ? (
                <>
                  <div className="stack-bar" role="img" aria-label="Share of vehicles by type">
                    {VEHICLE_TYPES.filter((t) => summary.vehicleTotals[t] > 0).map((t) => (
                      <span key={t} style={{ width: `${(summary.vehicleTotals[t] / summary.totalVehicles) * 100}%`, background: vehicleColor(t) }} />
                    ))}
                  </div>
                  <ul className="legend">
                    {VEHICLE_TYPES.map((type) => {
                      const quantity = summary.vehicleTotals[type]
                      const share = Math.round((quantity / summary.totalVehicles) * 1000) / 10
                      return (
                        <li key={type}>
                          <VehicleTile type={type} />
                          <span className="legend-name">{VEHICLES[type].label}</span>
                          <span className="legend-val"><strong>{share}%</strong> <span className="muted small">({quantity.toLocaleString()})</span></span>
                        </li>
                      )
                    })}
                  </ul>
                </>
              ) : <p className="empty-inline muted">No submitted counts in this period.</p>}
            </article>

            <article className="card panel">
              <div className="panel-head">
                <h2>Session progress</h2>
                <p className="muted small">Submitted versus assigned in this period</p>
              </div>
              <div className="progress-wrap">
                <div className="donut" role="progressbar" aria-label="Session completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow={summary.completion}>
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle cx="50" cy="50" r="42" className="donut-track" />
                    {summary.completion > 0 && <circle cx="50" cy="50" r="42" className="donut-fill" strokeDasharray={`${(C * summary.completion) / 100} ${C}`} />}
                  </svg>
                  <strong>{summary.completion}%</strong>
                </div>
                <ul className="progress-legend">
                  <li><i className="legend-dot submitted" /><span>Submitted</span><strong>{summary.submittedCount}</strong></li>
                  <li><i className="legend-dot assigned" /><span>Assigned</span><strong>{summary.assignedCount}</strong></li>
                </ul>
              </div>
            </article>
          </div>

          <div className="grid-2">
            <article className="card panel">
              <div className="panel-head">
                <h2>Busiest hours</h2>
                <p className="muted small">Vehicles counted by session start hour</p>
              </div>
              {summary.hoursByVolume.length > 0 ? summary.hoursByVolume.map(([hour, quantity], i) => (
                <BarRow key={hour} label={fmtHour(hour)} value={quantity.toLocaleString()} pct={(quantity / summary.maxHour) * 100} hot={i === 0} />
              )) : <p className="empty-inline muted">No hourly data in this period.</p>}
            </article>

            <article className="card panel">
              <div className="panel-head">
                <h2>Top count sites</h2>
                <p className="muted small">Ranked by submitted vehicle volume</p>
              </div>
              {summary.sitesByVolume.length > 0 ? summary.sitesByVolume.map((site, i) => (
                <BarRow key={site.id} label={site.name} title={site.name} value={Number(site.total_vehicles).toLocaleString()} pct={(site.total_vehicles / summary.maxSite) * 100} hot={i === 0} />
              )) : <p className="empty-inline muted">No submitted counts in this period.</p>}
            </article>
          </div>

          <article className="card panel">
            <div className="panel-head">
              <h2>Recent sessions</h2>
              <p className="muted small">Latest activity in the selected date range</p>
            </div>
            {data.recent.length === 0 ? <EmptyState icon="sessions" title="No sessions in this date range">Try a longer range to see earlier activity.</EmptyState> : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr><th scope="col">Count site</th><th scope="col">Date and time</th><th className="col-enum" scope="col">Enumerator</th><th scope="col">Status</th></tr>
                  </thead>
                  <tbody>
                    {data.recent.map((session) => (
                      <tr key={session.id}>
                        <td><strong>{session.site_name}</strong></td>
                        <td>{fmtDate(session.session_date)}<span className="muted td-sub">{hourRange(session.start_hour)}</span></td>
                        <td className="col-enum"><span className="who"><Avatar name={session.enumerator_name} size={24} />{session.enumerator_name}</span></td>
                        <td><StatusBadge status={session.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </>
      )}
    </section>
  )
}
