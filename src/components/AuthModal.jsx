import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import useStore from '../store/useStore'

export default function AuthModal() {
  const authModal = useStore((s) => s.authModal)
  const setAuthModal = useStore((s) => s.setAuthModal)
  const login = useStore((s) => s.login)
  const addFunds = useStore((s) => s.addFunds)
  const player = useStore((s) => s.player)
  const addToast = useStore((s) => s.addToast)
  const activateWelcomeBonuses = useStore((s) => s.activateWelcomeBonuses)

  const [tab, setTab] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  /** null | 'match100' | 'fiveForTwenty' — only one welcome offer */
  const [welcomeOffer, setWelcomeOffer] = useState(null)

  useEffect(() => {
    if (authModal === 'login' || authModal === 'signup') {
      setTab(authModal)
    }
  }, [authModal])

  useEffect(() => {
    if (authModal === 'signup') {
      setWelcomeOffer(null)
    }
  }, [authModal])

  useEffect(() => {
    if (!authModal) return
    const onKey = (e) => {
      if (e.key === 'Escape') setAuthModal(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [authModal, setAuthModal])

  if (!authModal) return null

  const close = () => setAuthModal(null)

  const doLogin = () => {
    login()
    addFunds(1240)
    addToast(`Welcome back, ${player.username}!`, 'success')
  }

  const doSignup = () => {
    activateWelcomeBonuses(welcomeOffer)
    login()
    addFunds(1240)
    const bonusLabel =
      welcomeOffer === 'match100'
        ? '100% deposit match up to $100'
        : welcomeOffer === 'fiveForTwenty'
          ? 'Deposit $5, get $20'
          : null
    const bonusPart = bonusLabel
      ? ` Welcome bonus: ${bonusLabel}.`
      : ' No welcome bonus selected.'
    addToast(`Welcome to NOVA.gg, ${username || player.username}!${bonusPart}`, 'success')
  }

  return (
    <div
      className="auth-modal-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        className={`auth-modal-3d-wrap${tab === 'signup' ? ' auth-modal-3d-wrap--wide' : ''}`}
      >
        <div className="auth-modal-3d-plate" aria-hidden />
        <div
          className={`auth-modal${tab === 'signup' ? ' auth-modal--wide' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
        <div className="auth-modal-specular" aria-hidden />
        <button type="button" className="auth-modal-close" onClick={close} aria-label="Close">
          <X size={20} strokeWidth={2} />
        </button>

        <div className="auth-modal-tabs">
          <button
            type="button"
            className={`auth-modal-tab${tab === 'login' ? ' on' : ''}`}
            onClick={() => setTab('login')}
          >
            Log in
          </button>
          <button
            type="button"
            className={`auth-modal-tab${tab === 'signup' ? ' on' : ''}`}
            onClick={() => setTab('signup')}
          >
            Sign up
          </button>
        </div>

        {tab === 'login' && (
          <div className="auth-modal-body auth-modal-body--single">
            <h2 id="auth-modal-title" className="auth-modal-title">
              Welcome back
            </h2>
            <p className="auth-modal-lead">Sign in to play, deposit, and track rewards.</p>
            <label className="auth-field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="auth-field">
              <span>Password</span>
              <input
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button type="button" className="auth-modal-submit" onClick={doLogin}>
              Sign in
            </button>
            <button type="button" className="auth-modal-guest" onClick={doLogin}>
              Continue as guest
            </button>
          </div>
        )}

        {tab === 'signup' && (
          <div className="auth-modal-body auth-modal-body--split">
            <div className="auth-modal-form-col">
              <h2 id="auth-modal-title" className="auth-modal-title">
                Create account
              </h2>
              <p className="auth-modal-lead">Join NOVA.gg and claim your welcome offer.</p>
              <label className="auth-field">
                <span>Username</span>
                <input
                  type="text"
                  autoComplete="username"
                  placeholder="CoolPlayer"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </label>
              <label className="auth-field">
                <span>Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="auth-field">
                <span>Password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button type="button" className="auth-modal-submit" onClick={doSignup}>
                Sign up &amp; claim
              </button>
            </div>
            <div className="auth-modal-bonus-col" aria-label="Welcome bonus">
              <p className="auth-bonus-choose-label">Welcome bonus</p>
              <p className="auth-bonus-choose-hint">Optional — pick one offer. Details appear below.</p>
              <div className="auth-bonus-radio-group" role="radiogroup" aria-label="Choose welcome offer">
                <label className="auth-bonus-radio">
                  <input
                    type="radio"
                    className="auth-bonus-radio__input"
                    name="signup-welcome-offer"
                    checked={welcomeOffer === 'match100'}
                    onChange={() => setWelcomeOffer('match100')}
                  />
                  <span className="auth-bonus-radio__face" aria-hidden />
                  <span className="auth-bonus-radio__text">100% deposit match up to $100</span>
                </label>
                <label className="auth-bonus-radio">
                  <input
                    type="radio"
                    className="auth-bonus-radio__input"
                    name="signup-welcome-offer"
                    checked={welcomeOffer === 'fiveForTwenty'}
                    onChange={() => setWelcomeOffer('fiveForTwenty')}
                  />
                  <span className="auth-bonus-radio__face" aria-hidden />
                  <span className="auth-bonus-radio__text">Deposit $5, get $20</span>
                </label>
              </div>
              {welcomeOffer && (
                <button
                  type="button"
                  className="auth-bonus-clear"
                  onClick={() => setWelcomeOffer(null)}
                >
                  Clear selection
                </button>
              )}
              {welcomeOffer === 'match100' && (
                <div className="auth-bonus-detail-slot" aria-live="polite">
                  <div className="auth-bonus-card">
                    <div className="auth-bonus-chip">
                      <span className="auth-bonus-dot" />
                      Deposit match
                    </div>
                    <p className="auth-bonus-headline">100% match up to $100</p>
                    <p className="auth-bonus-text">
                      We&apos;ll match your first qualifying deposit dollar-for-dollar, up to $100 in bonus funds. Example:
                      deposit $80 → $80 bonus. Minimum deposit to trigger the offer applies.
                    </p>
                    <ul className="auth-bonus-list">
                      <li>Max bonus credit: $100</li>
                      <li>Bonus unlocks after cleared deposit</li>
                      <li>Standard wagering requirements apply before withdrawal</li>
                    </ul>
                  </div>
                </div>
              )}
              {welcomeOffer === 'fiveForTwenty' && (
                <div className="auth-bonus-detail-slot" aria-live="polite">
                  <div className="auth-bonus-card">
                    <div className="auth-bonus-chip">
                      <span className="auth-bonus-dot" />
                      Starter boost
                    </div>
                    <p className="auth-bonus-headline">$5 deposit → $20 extra</p>
                    <p className="auth-bonus-text">
                      Make a single qualifying deposit of exactly $5 and receive $20 in bonus play credit on top of your
                      deposit. Ideal for trying originals with a small first top-up.
                    </p>
                    <ul className="auth-bonus-list">
                      <li>One-time offer for new accounts</li>
                      <li>Bonus credited after the $5 deposit posts</li>
                      <li>Subject to playthrough and game eligibility rules</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  )
}
