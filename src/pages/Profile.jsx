import { useState } from 'react'
import { Shield, Zap, Gift, Star } from 'lucide-react'
import useStore from '../store/useStore'

export default function Profile() {
  const isLoggedIn = useStore((s) => s.isLoggedIn)
  const setAuthModal = useStore((s) => s.setAuthModal)
  const player = useStore(s => s.player)
  const level = useStore(s => s.level)
  const xp = useStore(s => s.xp)
  const logout = useStore(s => s.logout)
  const updatePlayer = useStore(s => s.updatePlayer)

  const [displayName, setDisplayName] = useState(player.username)
  const [email, setEmail] = useState(player.email)
  const [password, setPassword] = useState('')
  const [hideProfile, setHideProfile] = useState(false)
  const [sound, setSound] = useState(true)
  const [notifications, setNotifications] = useState(true)
  const [toast, setToast] = useState(false)

  const xpNeeded = level * 1000
  const xpPct = Math.min((xp / xpNeeded) * 100, 100)

  const handleSave = () => {
    updatePlayer({ username: displayName, email })
    setToast(true)
    setTimeout(() => setToast(false), 2000)
  }

  const handleLogout = () => {
    logout()
  }

  if (!isLoggedIn) {
    return (
      <div className="auth-page-gate">
        <div className="auth-page-gate-inner">
          <h2 className="auth-page-gate-title">Log in to view your profile</h2>
          <p className="auth-page-gate-text">Create an account or sign in to manage settings and rewards.</p>
          <div className="auth-page-gate-btns">
            <button type="button" className="btn-primary" onClick={() => setAuthModal('login')}>
              Log in
            </button>
            <button type="button" className="btn-dim" onClick={() => setAuthModal('signup')}>
              Sign up
            </button>
          </div>
        </div>
      </div>
    )
  }

  const stats = [
    { label: 'Total bets', val: '1,284' },
    { label: 'Total wagered', val: '$48,320' },
    { label: 'Win rate', val: '52.4%' },
    { label: 'Biggest win', val: '+$4,200' },
    { label: 'Favorite game', val: 'Roulette' },
    { label: 'Net profit', val: '+$2,140' },
  ]

  const perks = [
    { icon: Shield, text: 'Priority support' },
    { icon: Zap, text: '2× XP boost' },
    { icon: Gift, text: 'Daily reward chest' },
    { icon: Star, text: 'Exclusive games access' },
  ]

  return (
    <div className="profile-page">
      <div className="pf-header">
        <div className="pf-hero-chip">Profile</div>
        <div className="pf-header-inner">
          <div className="pf-avatar">{player.username.charAt(0).toUpperCase()}</div>
          <div className="pf-user-info">
            <div className="pf-username">{player.username}</div>
            <div className="pf-email">{player.email}</div>
            <div className="pf-member">Member since {player.memberSince}</div>
          </div>
          <div className="pf-level-inline">
            <div className="pf-level-badge">Lv {level}</div>
            <div className="pf-level-label">Level {level}</div>
          </div>
        </div>
      </div>

      <div className="pf-grid">
        <div className="pf-card">
          <div className="pf-card-title">Level progress</div>
          <div className="pf-level-big">Level {level}</div>
          <div className="pf-level-sub">{xp} / {xpNeeded} XP to next level</div>
          <div className="pf-xp-bar">
            <div className="pf-xp-fill" style={{ width: `${xpPct}%` }} />
          </div>
          <div className="pf-xp-text">{xpPct.toFixed(1)}% complete</div>
          <div className="pf-perks">
            {perks.map((p, i) => {
              const Icon = p.icon
              return (
                <div key={i} className="pf-perk">
                  <span className="pf-perk-ico"><Icon size={14} /></span>
                  {p.text}
                </div>
              )
            })}
          </div>
        </div>

        <div className="pf-card">
          <div className="pf-card-title">Statistics</div>
          <div className="pf-stat-list">
            {stats.map((s, i) => (
              <div key={i} className="pf-stat-row">
                <span className="pf-stat-label">{s.label}</span>
                <span className="pf-stat-val">{s.val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="pf-card pf-settings">
        <div className="pf-settings-title">Account Settings</div>

        <div className="pf-field-group">
          <div className="pf-field-wrap">
            <label>Display name</label>
            <input className="pf-field-input" value={displayName} onChange={e => setDisplayName(e.target.value)} />
          </div>
          <div className="pf-field-wrap">
            <label>Email</label>
            <input className="pf-field-input" type="email" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div className="pf-field-wrap">
            <label>Password</label>
            <input className="pf-field-input" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} />
          </div>
        </div>

        <div className="pf-toggles">
          <div className="pf-toggle-row">
            <span className="pf-toggle-label">Hide profile</span>
            <button type="button" className={`pf-toggle ${hideProfile ? 'on' : ''}`} onClick={() => setHideProfile(!hideProfile)} aria-pressed={hideProfile}>
              <span />
            </button>
          </div>
          <div className="pf-toggle-row">
            <span className="pf-toggle-label">Sound effects</span>
            <button type="button" className={`pf-toggle ${sound ? 'on' : ''}`} onClick={() => setSound(!sound)} aria-pressed={sound}>
              <span />
            </button>
          </div>
          <div className="pf-toggle-row">
            <span className="pf-toggle-label">Notifications</span>
            <button type="button" className={`pf-toggle ${notifications ? 'on' : ''}`} onClick={() => setNotifications(!notifications)} aria-pressed={notifications}>
              <span />
            </button>
          </div>
        </div>

        <div className="pf-divider" />

        <div className="pf-actions">
          <button type="button" className="pf-btn-save" onClick={handleSave}>Save changes</button>
          <button type="button" className="pf-btn-logout" onClick={handleLogout}>Logout</button>
        </div>
      </div>

      {toast && <div className="pf-toast show">Changes saved</div>}
    </div>
  )
}
