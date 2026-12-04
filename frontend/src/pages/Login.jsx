import { useState } from 'react'
import { api } from '../api.js'
import { ErrorBox } from '../ui.jsx'

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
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
          <div className="login-brand">
            <span className="login-mark" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>BilangSasakyan</span>
          </div>
          <div className="login-message">
            <p className="login-eyebrow">BAGONG TANAW PLANNING OFFICE</p>
            <h1>Every journey<br />starts with insight.</h1>
            <p className="login-description">
              A thoughtful way to gather the traffic data that helps our communities move forward.
            </p>
          </div>
          <div className="login-footer">
            <span className="login-footer-line" />
            <span>Traffic Count Survey</span>
          </div>
        </section>

        <section className="login-content">
          <div className="login-form-wrap">
            <p className="login-eyebrow">WELCOME BACK</p>
            <h2>Sign in to your account</h2>
            <p className="login-subtitle">Enter your credentials to continue to the survey workspace.</p>
            <form onSubmit={submit} className="stack login-form">
              <label>Username
                <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" required autoFocus />
              </label>
              <label>Password
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
              </label>
              <ErrorBox message={error} />
              <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}<span aria-hidden="true">→</span></button>
            </form>
            <section className="demo-accounts" aria-label="Demo accounts">
              <h3>Demo accounts</h3>
              <div className="demo-account-row">
                <strong>Survey head</strong>
                <span>head / head@123</span>
              </div>
              <div className="demo-account-row">
                <strong>Enumerator</strong>
                <span>enum1, enum2, enum3 / enum@123</span>
              </div>
            </section>
            <p className="demo-note">Sample credentials for testing only.</p>
            <p className="login-secure"><span aria-hidden="true">◆</span> Secure access for authorized survey staff</p>
          </div>
        </section>
      </div>
    </main>
  )
}
