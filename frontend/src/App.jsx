import { useEffect, useState } from 'react'
import { api } from './api.js'
import Login from './pages/Login.jsx'
import Sites from './pages/Sites.jsx'
import Sessions from './pages/Sessions.jsx'
import Results from './pages/Results.jsx'
import MySessions from './pages/MySessions.jsx'
import Counts from './pages/Counts.jsx'
import Overview from './pages/Overview.jsx'
import { Avatar, BrandMark, DialogHost, Icon, ToastHost, useTheme } from './ui.jsx'

const isStaging = window.location.hostname.includes('-dev.')

const TABS = {
  survey_head: [['overview', 'Overview', 'overview'], ['sites', 'Sites', 'sites'], ['sessions', 'Sessions', 'sessions'], ['results', 'Results', 'results']],
  enumerator: [['mine', 'My sessions', 'mine']],
}

export default function App() {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)
  const [tab, setTab] = useState(null)
  const [openId, setOpenId] = useState(null) // session whose counts are open
  const [theme, toggleTheme] = useTheme()

  // Who am I? (the PHP session cookie tells us)
  useEffect(() => {
    api.get('login.php').then(setUser).catch(() => setUser(null)).finally(() => setChecking(false))
    const lost = () => { setUser(null); setOpenId(null) }
    window.addEventListener('auth-lost', lost)
    return () => window.removeEventListener('auth-lost', lost)
  }, [])

  const tabs = user ? TABS[user.role] || [] : []
  const current = tab || tabs[0]?.[0]

  useEffect(() => {
    const label = tabs.find(([key]) => key === current)?.[1]
    document.title = user && label ? `${openId ? 'Session counts' : label} – BilangSasakyan` : 'BilangSasakyan – Traffic Count Survey'
  }, [user, current, openId]) // eslint-disable-line react-hooks/exhaustive-deps

  function handleLogin(u) {
    setUser(u)
    setTab(TABS[u.role][0][0])
    setOpenId(null)
  }

  async function logout() {
    try { await api.del('login.php') } catch { /* ignore */ }
    setUser(null); setTab(null); setOpenId(null)
  }

  const themeButton = (
    <button type="button" className="ghost icon-btn theme-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} title={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
    </button>
  )

  if (checking) {
    return (
      <div className="boot" role="status" aria-label="Loading">
        <BrandMark size={48} />
      </div>
    )
  }

  if (!user) {
    return (
      <>
        {isStaging && <div className="staging">Staging: dev branch</div>}
        <Login onLogin={handleLogin} />
        <div className="login-theme">{themeButton}</div>
        <ToastHost />
      </>
    )
  }

  const roleLabel = user.role === 'survey_head' ? 'Survey head' : 'Enumerator'
  const go = (key) => { setTab(key); setOpenId(null); window.scrollTo({ top: 0 }) }

  return (
    <>
      {isStaging && <div className="staging">Staging: this is your dev branch, not the released version</div>}
      <div className={`app-layout${openId ? ' in-detail' : ''}`}>
        <aside className="sidebar">
          <div className="brand"><BrandMark /><span>BilangSasakyan</span></div>
          <nav className="nav" aria-label="Main navigation">
            {tabs.map(([key, label, icon]) => (
              <button key={key} className={current === key ? 'nav-item active' : 'nav-item'} aria-current={current === key ? 'page' : undefined} onClick={() => go(key)}>
                <Icon name={icon} size={19} />{label}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="side-user">
              <Avatar name={user.name} size={38} />
              <div className="side-identity">
                <strong title={user.name}>{user.name}</strong>
                <span>{roleLabel}</span>
              </div>
            </div>
            <div className="side-actions">
              <button type="button" className="side-btn" onClick={toggleTheme}>
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />{theme === 'dark' ? 'Light' : 'Dark'}
              </button>
              <button type="button" className="side-btn" onClick={logout}><Icon name="logout" size={17} />Log out</button>
            </div>
          </div>
        </aside>

        <header className="topbar">
          <div className="brand"><BrandMark size={30} /><span>BilangSasakyan</span></div>
          <div className="topbar-actions">
            {themeButton}
            <button type="button" className="ghost icon-btn" onClick={logout} aria-label="Log out" title={`Log out ${user.name}`}><Icon name="logout" size={18} /></button>
          </div>
        </header>

        <main className="wrap">
          <div key={openId ? `counts-${openId}` : current} className="view">
            {openId ? (
              <Counts sessionId={openId} user={user} onBack={() => setOpenId(null)} />
            ) : (
              <>
                {user.role === 'survey_head' && current === 'sites' && <Sites />}
                {user.role === 'survey_head' && current === 'overview' && <Overview />}
                {user.role === 'survey_head' && current === 'sessions' && <Sessions onOpen={setOpenId} />}
                {user.role === 'survey_head' && current === 'results' && <Results />}
                {user.role === 'enumerator' && <MySessions user={user} onOpen={setOpenId} />}
              </>
            )}
          </div>
        </main>

        {tabs.length > 1 && (
          <nav className="bottom-nav" aria-label="Main navigation">
            {tabs.map(([key, label, icon]) => (
              <button key={key} className={current === key ? 'bnav-item active' : 'bnav-item'} aria-current={current === key ? 'page' : undefined} onClick={() => go(key)}>
                <Icon name={icon} size={21} /><span>{label}</span>
              </button>
            ))}
          </nav>
        )}
      </div>
      <DialogHost />
      <ToastHost />
    </>
  )
}
