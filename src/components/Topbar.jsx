import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Check,
  Search,
  Bell,
  User,
  LogOut,
  Settings,
  Star,
  Plus,
  Gem,
  TrendingUp,
  Flame,
  CheckCircle,
  Package,
  Zap,
  Trophy,
  Clock,
  Volume2,
  VolumeX,
  Banknote,
} from 'lucide-react'
import useStore from '../store/useStore'

function formatBalance(val) {
  return '$' + val.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

const PRESETS = [10, 50, 100, 500, 1000, 5000]

function inventorySum(inv) {
  return inv.common + inv.uncommon + inv.rare + inv.epic
}

export default function Topbar() {
  const navigate = useNavigate()
  const location = useLocation()
  const isLoggedIn = useStore((s) => s.isLoggedIn)
  const setAuthModal = useStore((s) => s.setAuthModal)
  const balance = useStore((s) => s.balance)
  const player = useStore((s) => s.player)
  const logout = useStore((s) => s.logout)
  const streak = useStore((s) => s.streak)
  const inventory = useStore((s) => s.inventory)
  const dailyMissions = useStore((s) => s.dailyMissions)
  const missionProgress = useStore((s) => s.missionProgress)
  const activeEvents = useStore((s) => s.activeEvents)
  const sandboxMode = useStore((s) => s.sandboxMode)
  const toggleSandbox = useStore((s) => s.toggleSandbox)
  const addFunds = useStore((s) => s.addFunds)
  const cashOut = useStore((s) => s.cashOut)
  const notifications = useStore((s) => s.notifications)
  const markNotificationsRead = useStore((s) => s.markNotificationsRead)
  const addToast = useStore((s) => s.addToast)
  const soundVolume = useStore((s) => s.soundVolume)
  const soundMuted = useStore((s) => s.soundMuted)
  const setSoundVolume = useStore((s) => s.setSoundVolume)
  const setSoundMuted = useStore((s) => s.setSoundMuted)
  const toggleSoundMuted = useStore((s) => s.toggleSoundMuted)

  const [ddOpen, setDdOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [depositOpen, setDepositOpen] = useState(false)
  const [cashOutOpen, setCashOutOpen] = useState(false)
  const [selectedPreset, setSelectedPreset] = useState(null)
  const [depositInput, setDepositInput] = useState('')
  const [cashOutInput, setCashOutInput] = useState('')
  const [cashOutPreset, setCashOutPreset] = useState(null)
  const [nowTs, setNowTs] = useState(() => new Date().getTime())
  const [soundOpen, setSoundOpen] = useState(false)
  const ddRef = useRef(null)
  const notifRef = useRef(null)
  const soundRef = useRef(null)

  const workshopTotal = inventorySum(inventory)
  const missionIncomplete = dailyMissions.filter((m) => {
    const p = missionProgress[m.id]
    return !p || p.completed !== true
  }).length

  useEffect(() => {
    const handler = (e) => {
      if (ddRef.current && !ddRef.current.contains(e.target)) setDdOpen(false)
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
      if (soundRef.current && !soundRef.current.contains(e.target)) setSoundOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => {
    if (!depositOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') setDepositOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [depositOpen])

  useEffect(() => {
    if (!cashOutOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') setCashOutOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [cashOutOpen])

  useEffect(() => {
    if (!soundOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') setSoundOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [soundOpen])

  useEffect(() => {
    const id = setInterval(() => setNowTs(new Date().getTime()), 60000)
    return () => clearInterval(id)
  }, [])

  const soundVolSafe = typeof soundVolume === 'number' ? soundVolume : 1
  const soundLevelPct = Math.round((soundMuted ? 0 : soundVolSafe) * 100)

  const unreadCount = notifications.filter((n) => !n.read).length
  const latestNotifications = notifications.slice(0, 10)
  const relTime = (iso) => {
    const ms = nowTs - new Date(iso).getTime()
    const min = Math.floor(ms / 60000)
    if (min < 1) return 'just now'
    if (min < 60) return `${min} min ago`
    const hr = Math.floor(min / 60)
    if (hr < 24) return `${hr}h ago`
    return `${Math.floor(hr / 24)}d ago`
  }
  const notifIcon = (type) => {
    if (type === 'level_up') return TrendingUp
    if (type === 'streak_milestone') return Flame
    if (type === 'mission_complete') return CheckCircle
    if (type === 'component_drop') return Package
    if (type === 'event_start') return Zap
    if (type === 'big_win') return Trophy
    if (type === 'boost_expired') return Clock
    return Bell
  }

  const path = location.pathname
  const navItems = [
    { key: 'casino', label: 'Casino', path: '/', active: path === '/' },
    {
      key: 'streak',
      label: 'Streak',
      path: '/streak',
      active: path === '/streak',
      pulseGreen: streak.currentDays > 0,
    },
    {
      key: 'workshop',
      label: 'Workshop',
      path: '/workshop',
      active: path === '/workshop',
      badgeNum: workshopTotal,
    },
    {
      key: 'missions',
      label: 'Missions',
      path: '/missions',
      active: path === '/missions',
      badgeNum: missionIncomplete,
    },
    { key: 'leaderboard', label: 'Leaderboard', path: '/leaderboard', active: path === '/leaderboard' },
    {
      key: 'events',
      label: 'Events',
      path: '/events',
      active: path === '/events',
      pulseOrange: activeEvents.some((e) => e.active),
    },
  ]

  const openDeposit = () => {
    setSelectedPreset(null)
    setDepositInput('')
    setDepositOpen(true)
  }

  const pickPreset = (n) => {
    setSelectedPreset(n)
    setDepositInput(String(n))
  }

  const onDepositInput = (e) => {
    const v = e.target.value.replace(/[^\d.]/g, '')
    setDepositInput(v)
    setSelectedPreset(null)
  }

  const depositValid = (() => {
    const n = parseFloat(String(depositInput).replace(/,/g, ''))
    return Number.isFinite(n) && n >= 1 && n <= 100000
  })()

  const submitDeposit = useCallback(() => {
    const n = parseFloat(depositInput.replace(/,/g, ''))
    if (!Number.isFinite(n) || n < 1 || n > 100000) return
    addFunds(n)
    setDepositOpen(false)
    addToast(`${formatBalance(n)} added to your balance`, 'success')
  }, [addFunds, depositInput, addToast])

  const openCashOut = () => {
    setCashOutPreset(null)
    setCashOutInput('')
    setCashOutOpen(true)
  }

  const pickCashOutPreset = (n) => {
    const max = Math.floor(balance * 100) / 100
    const v = Math.min(n, max)
    setCashOutPreset(n)
    setCashOutInput(v > 0 ? String(v) : '')
  }

  const onCashOutInput = (e) => {
    const v = e.target.value.replace(/[^\d.]/g, '')
    setCashOutInput(v)
    setCashOutPreset(null)
  }

  const cashOutValid = (() => {
    const n = parseFloat(String(cashOutInput).replace(/,/g, ''))
    return Number.isFinite(n) && n >= 1 && n <= balance
  })()

  const submitCashOut = useCallback(() => {
    const n = parseFloat(String(cashOutInput).replace(/,/g, ''))
    if (!Number.isFinite(n) || n < 1 || n > balance) return
    const ok = cashOut(n)
    if (!ok) return
    setCashOutOpen(false)
    addToast(`${formatBalance(n)} cash out requested — funds removed from balance`, 'success')
  }, [cashOut, cashOutInput, balance, addToast])

  return (
    <>
      <div className="topbar">
        <div className="logo" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
          <div className="logo-mark">
            <Check size={16} color="#061209" strokeWidth={3} />
          </div>
          <span>NOVA.gg</span>
        </div>

        <div className="top-links">
          {navItems.map((link) => (
            <button
              key={link.key}
              type="button"
              className={`tl${link.active ? ' on' : ''}`}
              onClick={() => navigate(link.path)}
            >
              {link.label}
              {link.pulseGreen && <span className="top-pulse top-pulse--green" aria-hidden />}
              {link.pulseOrange && <span className="top-pulse top-pulse--hot" aria-hidden />}
              {typeof link.badgeNum === 'number' && (
                <span className="si-num top-tl-badge">{link.badgeNum}</span>
              )}
            </button>
          ))}
        </div>

        {isLoggedIn ? (
          <div className="tb-logged-wrap">
            <div className="search-cluster" ref={soundRef}>
              <button
                type="button"
                className={`sound-top-btn${soundOpen ? ' on' : ''}${soundMuted ? ' muted' : ''}`}
                aria-label="Sound settings"
                aria-expanded={soundOpen}
                onClick={() => setSoundOpen((o) => !o)}
              >
                {soundMuted ? <VolumeX size={18} strokeWidth={2} /> : <Volume2 size={18} strokeWidth={2} />}
              </button>
              <div className={`sound-pop${soundOpen ? '' : ' dd-hidden'}`} role="dialog" aria-label="Volume">
                <div className="sound-pop-inner">
                  <div className="sound-pop-title">Sound</div>
                  <button
                    type="button"
                    className={`sound-btn-3d mute${soundMuted ? ' active' : ''}`}
                    onClick={() => toggleSoundMuted()}
                  >
                    {soundMuted ? 'Unmute' : 'Mute'}
                  </button>
                  <label className="sound-slider-label">
                    <span>Volume</span>
                    <span className="sound-pct">{soundLevelPct}%</span>
                  </label>
                  <input
                    type="range"
                    className="sound-slider"
                    min={0}
                    max={100}
                    value={soundLevelPct}
                    onChange={(e) => {
                      const v = Number(e.target.value) / 100
                      setSoundVolume(v)
                      if (v > 0) setSoundMuted(false)
                    }}
                  />
                  <div className="sound-presets">
                    {[0, 25, 50, 75, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        className="sound-preset-3d"
                        onClick={() => {
                          setSoundVolume(pct / 100)
                          if (pct > 0) setSoundMuted(false)
                        }}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="search-wrap">
                <Search size={14} className="search-ico" />
                <input className="search-input" placeholder="Search games..." />
              </div>
            </div>

            <div className="tb-right">
              <div className="balance-box">
                <div className="balance-inner">
                  <span className="bal-val">{formatBalance(balance)}</span>
                </div>
                <button type="button" className="cashout-btn" aria-label="Cash out" onClick={openCashOut}>
                  <Banknote size={16} strokeWidth={2} />
                </button>
                <button type="button" className="deposit-btn" aria-label="Deposit" onClick={openDeposit}>
                  <Plus size={16} />
                </button>
              </div>

          <div className="gem-box">
            <Gem size={14} aria-hidden />
            <span>0</span>
            <span className="gem-caret" aria-hidden />
          </div>

          <div className="avatar-wrap" ref={notifRef}>
            <button className="icon-btn" aria-label="Notifications" onClick={() => setNotifOpen((p) => !p)}>
              <Bell size={18} />
              {unreadCount > 0 && <span className="notif-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>
            <div className={`dropdown notif-dd${notifOpen ? '' : ' dd-hidden'}`}>
              <div className="dd-user">
                <div className="dd-name">Notifications</div>
                <button type="button" className="dd-mark" onClick={markNotificationsRead}>Mark all as read</button>
              </div>
              {latestNotifications.length === 0 ? (
                <div className="dd-empty">No notifications yet</div>
              ) : (
                latestNotifications.map((n) => {
                  const Icon = notifIcon(n.type)
                  return (
                    <div key={n.id} className={`dd-item notif-item${!n.read ? ' unread' : ''}`}>
                      <Icon size={15} />
                      <div className="notif-body">
                        <div>{n.message || n.type}</div>
                        <small>{relTime(n.createdAt)}</small>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          <div className="avatar-wrap" ref={ddRef}>
            <button
              className="avatar-btn"
              onClick={() => setDdOpen((prev) => !prev)}
              aria-label="User menu"
            >
              <User size={18} />
            </button>

            <div className={`dropdown${ddOpen ? '' : ' dd-hidden'}`}>
              <div className="dd-user">
                <div className="dd-name">{player.username}</div>
                <div className="dd-email">{player.email}</div>
              </div>
              <div className="dd-divider" />
              <button
                className="dd-item"
                onClick={() => {
                  navigate('/profile')
                  setDdOpen(false)
                }}
              >
                <User size={15} /> Profile
              </button>
              <button
                className="dd-item"
                onClick={() => {
                  navigate('/vip')
                  setDdOpen(false)
                }}
              >
                <Star size={15} /> VIP Status
              </button>
              <button className="dd-item">
                <Settings size={15} /> Transaction history
              </button>
              <button className="dd-item">
                <Settings size={15} /> Settings
              </button>
              <div className="dd-divider" />
              <div className="dd-sandbox">
                <div className="dd-sandbox-label">
                  <span>Sandbox mode</span>
                  {sandboxMode && <span className="sandbox-inline-badge">SANDBOX</span>}
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={sandboxMode}
                  className={`sandbox-toggle${sandboxMode ? ' on' : ''}`}
                  onClick={() => toggleSandbox()}
                >
                  <span className="sandbox-toggle-knob" />
                </button>
              </div>
              <div className="dd-divider" />
              <button
                className="dd-item logout"
                onClick={() => {
                  logout()
                  setDdOpen(false)
                }}
              >
                <LogOut size={15} /> Log out
              </button>
            </div>
          </div>
        </div>
          </div>
        ) : (
          <div className="tb-auth">
            <button type="button" className="tb-auth-btn tb-auth-btn--ghost" onClick={() => setAuthModal('login')}>
              Log in
            </button>
            <button type="button" className="tb-auth-btn tb-auth-btn--solid" onClick={() => setAuthModal('signup')}>
              Sign up
            </button>
          </div>
        )}
      </div>

      {depositOpen && (
        <div
          className="deposit-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDepositOpen(false)
          }}
        >
          <div className="deposit-modal" role="dialog" aria-labelledby="deposit-title">
            <h2 id="deposit-title" className="deposit-modal-title">
              Add funds
            </h2>
            <div className="deposit-presets">
              {PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`deposit-preset${selectedPreset === n ? ' selected' : ''}`}
                  onClick={() => pickPreset(n)}
                >
                  ${n.toLocaleString('en-US')}
                </button>
              ))}
            </div>
            <label className="deposit-label" htmlFor="deposit-amt">
              Amount (USD)
            </label>
            <input
              id="deposit-amt"
              className="deposit-input"
              inputMode="decimal"
              placeholder="Enter amount"
              value={depositInput}
              onChange={onDepositInput}
            />
            <p className="deposit-hint">Min $1 · Max $100,000</p>
            <div className="deposit-actions">
              <button type="button" className="deposit-cancel" onClick={() => setDepositOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="deposit-add-funds"
                disabled={!depositValid}
                onClick={submitDeposit}
              >
                Add funds
              </button>
            </div>
          </div>
        </div>
      )}

      {cashOutOpen && (
        <div
          className="cashout-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCashOutOpen(false)
          }}
        >
          <div className="cashout-modal" role="dialog" aria-labelledby="cashout-title">
            <div className="cashout-modal__glow" aria-hidden />
            <div className="cashout-modal__body">
              <div className="cashout-modal__icon-wrap" aria-hidden>
                <Banknote size={28} strokeWidth={1.75} />
              </div>
              <h2 id="cashout-title" className="cashout-modal-title">
                Cash out
              </h2>
              <p className="cashout-modal-lead">
                Withdraw from your playable balance. Available: <strong>{formatBalance(balance)}</strong>
              </p>
              <div className="cashout-presets">
                {[10, 25, 50, 100, 250, 500].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`cashout-preset${cashOutPreset === n ? ' selected' : ''}`}
                    disabled={balance < n}
                    onClick={() => pickCashOutPreset(n)}
                  >
                    ${n.toLocaleString('en-US')}
                  </button>
                ))}
                <button
                  type="button"
                  className={`cashout-preset cashout-preset--max${cashOutPreset === -1 ? ' selected' : ''}`}
                  disabled={balance < 1}
                  onClick={() => {
                    setCashOutPreset(-1)
                    setCashOutInput(balance >= 1 ? balance.toFixed(2) : '')
                  }}
                >
                  Max
                </button>
              </div>
              <label className="cashout-label" htmlFor="cashout-amt">
                Amount (USD)
              </label>
              <input
                id="cashout-amt"
                className="cashout-input"
                inputMode="decimal"
                placeholder="0.00"
                value={cashOutInput}
                onChange={onCashOutInput}
              />
              <p className="cashout-hint">Min $1 · Cannot exceed available balance</p>
              <div className="cashout-actions">
                <button type="button" className="cashout-cancel" onClick={() => setCashOutOpen(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="cashout-submit"
                  disabled={!cashOutValid}
                  onClick={submitCashOut}
                >
                  Confirm cash out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </>
  )
}
