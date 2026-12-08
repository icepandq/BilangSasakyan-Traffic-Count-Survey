import { useState } from 'react'
import { api } from '../api.js'
import { BrandMark, ErrorBox, Icon, VEHICLES, VEHICLE_TYPES } from '../ui.jsx'

const DEMOS = [
  { role: 'Survey head', username: 'head', password: 'head@123' },
  { role: 'Enumerator', username: 'enum1', password: 'enum@123' },
]

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      onLogin(await api.post('login.php', { username, password }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <div className="login-card">
        <section className="login-intro" aria-label="About BilangSasakyan">
          <div className="brand"><BrandMark /><span>BilangSasakyan</span></div>
          <div className="login-message">
            <h1>Know when and where your roads run busiest.</h1>
            <p>Log hourly vehicle counts in the field, then see the peak hour and vehicle mix for every count site.</p>
          </div>
          <div>
            <div className="road" aria-hidden="true">
              {VEHICLE_TYPES.map((t, i) => <span key={t} className="road-vehicle" style={{ '--i': i }}>{VEHICLES[t].icon}</span>)}
            </div>
            <p className="login-org">Bagong Tanaw Planning Office</p>
          </div>
        </section>

        <section className="login-content">
          <div className="login-form-wrap">
            <h2>Sign in</h2>
            <p className="login-subtitle">Use your survey account to open your workspace.</p>
            <form onSubmit={submit} className="stack login-form">
              <label>Username
                <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" required autoFocus />
              </label>
              <label>Password
                <span className="pw">
                  <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
                  <button type="button" className="ghost icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                    <Icon name={show ? 'eyeOff' : 'eye'} size={18} />
                  </button>
                </span>
              </label>
              <ErrorBox message={error} />
              <button className="btn-lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
            </form>

            <section className="demo" aria-label="Demo accounts">
              <p className="demo-title">Try a demo account</p>
              <div className="demo-list">
                {DEMOS.map((d) => (
                  <button key={d.username} type="button" className="ghost demo-btn" onClick={() => { setUsername(d.username); setPassword(d.password); setError('') }}>
                    <strong>{d.role}</strong>
                    <span>{d.username}</span>
                  </button>
                ))}
              </div>
              <p className="muted small">Fills the form for you. Enumerators also include enum2 and enum3 (password enum@123). Sample credentials for testing only.</p>
            </section>
          </div>
        </section>
      </div>
    </main>
  )
}
