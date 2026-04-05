import { useState } from 'react'
import { Check } from 'lucide-react'
import useStore from '../store/useStore'

export default function Login() {
  const login = useStore(s => s.login)
  const addFunds = useStore(s => s.addFunds)
  const player = useStore(s => s.player)
  const addToast = useStore(s => s.addToast)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const handleLogin = () => {
    login()
    addFunds(1240)
    addToast(`Welcome back, ${player.username}!`, 'success')
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', position: 'relative', overflow: 'hidden' }}>
      <div className="login-glow" />
      <div className="login-card">
        <div className="login-logo">
          <div className="login-logo-mark">
            <Check size={20} color="#061209" strokeWidth={2.5} />
          </div>
          <div className="login-logo-name">NOVA.gg</div>
        </div>
        <h2>Welcome back</h2>
        <p>Sign in to your account</p>
        <div className="login-input-wrap">
          <label>Email</label>
          <input
            className="login-input"
            type="email"
            placeholder="you@email.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />
        </div>
        <div className="login-input-wrap">
          <label>Password</label>
          <input
            className="login-input"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={e => setPassword(e.target.value)}
          />
        </div>
        <button className="login-btn" onClick={handleLogin}>Sign in</button>
        <div className="login-divider">
          <div className="login-divider-line" />
          <div className="login-divider-text">or</div>
          <div className="login-divider-line" />
        </div>
        <button className="guest-btn" onClick={handleLogin}>Continue as guest</button>
        <div className="login-footer">No account? <span>Register for free</span></div>
      </div>
    </div>
  )
}
