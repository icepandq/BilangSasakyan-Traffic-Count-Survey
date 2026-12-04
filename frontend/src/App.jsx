import { useEffect, useState } from 'react'
import { api } from './api.js'
import Login from './pages/Login.jsx'
import Sites from './pages/Sites.jsx'
import Sessions from './pages/Sessions.jsx'
import Results from './pages/Results.jsx'
import MySessions from './pages/MySessions.jsx'
import Counts from './pages/Counts.jsx'
import Overview from './pages/Overview.jsx'

const isStaging = window.location.hostname.includes('-dev.')

const TABS = {
  survey_head: [['overview', 'Overview'], ['sites', 'Sites'], ['sessions', 'Sessions'], ['results', 'Results']],
  enumerator: [['mine', 'My sessions']],
}

export default function App() {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)
  const [tab, setTab] = useState(null)
  const [openId, setOpenId] = useState(null) // session whose counts are open

  // Who am I? (the PHP session cookie tells us)
  useEffect(() => {
    api.get('login.php').then(setUser).catch(() => setUser(null)).finally(() => setChecking(false))
    const lost = () => { setUser(null); setOpenId(null) }
    window.addEventListener('auth-lost', lost)
    return () => window.removeEventListener('auth-lost', lost)
  }, [])

  function handleLogin(u) {
    setUser(u)
    setTab(TABS[u.role][0][0])
    setOpenId(null)
  }

  async function logout() {
    try { await api.del('login.php') } catch { /* ignore */ }
    setUser(null); setTab(null); setOpenId(null)
  }

  if (checking) return <p className="muted center">Loading…</p>
  if (!user) return <>{isStaging && <div className="staging">STAGING: dev branch</div>}<Login onLogin={handleLogin} /></>

  const tabs = TABS[user.role] || []
  const current = tab || tabs[0]?.[0]

  return (
    <>
      {isStaging && <div className="staging">STAGING: this is your dev branch, not the released version</div>}
      <div className="app-layout">
        <aside className="sidebar">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true"><span /><span /><span /></span>
            <span>BilangSasakyan</span>
          </div>
          <nav className="tabs" aria-label="Main navigation">
            {tabs.map(([key, label]) => (
              <button key={key} className={current === key && !openId ? 'tab active' : 'tab'} onClick={() => { setTab(key); setOpenId(null) }}>{label}</button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-user">
              <span className="sidebar-avatar" aria-hidden="true">{user.name?.charAt(0).toUpperCase() || 'U'}</span>
              <div className="sidebar-identity">
                <strong>{user.name}</strong>
                <span className="role">{user.role === 'survey_head' ? 'Survey head' : 'Enumerator'}</span>
              </div>
            </div>
            <button className="ghost sidebar-logout" onClick={logout}>Log out</button>
          </div>
        </aside>

        <main className="wrap">
          <div key={openId ? `counts-${openId}` : current} className="view-transition">
            {openId ? (
              <Counts sessionId={openId} user={user} onBack={() => setOpenId(null)} />
            ) : (
              <>
                {user.role === 'survey_head' && current === 'sites' && <Sites />}
                {user.role === 'survey_head' && current === 'overview' && <Overview />}
                {user.role === 'survey_head' && current === 'sessions' && <Sessions onOpen={setOpenId} />}
                {user.role === 'survey_head' && current === 'results' && <Results />}
                {user.role === 'enumerator' && <MySessions onOpen={setOpenId} />}
              </>
            )}
          </div>
        </main>
      </div>
    </>
  )
}
