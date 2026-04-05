import { useEffect, useMemo, useState } from 'react'
import { Calendar, Zap } from 'lucide-react'
import useStore from '../store/useStore'
import { MOCK_EVENTS } from '../constants/mockEvents'

const fmtTime = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = String(Math.floor(total / 3600)).padStart(2, '0')
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const s = String(total % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}

const fmtStart = (ms) => {
  const days = Math.max(0, Math.floor(ms / (24 * 60 * 60 * 1000)))
  const rem = ms - days * 24 * 60 * 60 * 1000
  return `${days} days ${fmtTime(rem)}`
}

export default function Events() {
  const activeEvents = useStore((s) => s.activeEvents)
  const setActiveEvents = useStore((s) => s.setActiveEvents)
  const [nowTs, setNowTs] = useState(() => new Date().getTime())

  useEffect(() => {
    setActiveEvents(MOCK_EVENTS)
    const id = setInterval(() => setNowTs(new Date().getTime()), 1000)
    return () => clearInterval(id)
  }, [setActiveEvents])

  const active = useMemo(() => activeEvents.filter((e) => e.active), [activeEvents])
  const upcoming = useMemo(() => activeEvents.filter((e) => !e.active), [activeEvents])

  const badgeClass = (type) => {
    if (type === 'happy_hour') return 'si-chip'
    if (type === 'tournament') return 'ev-badge-purple'
    return 'ev-badge-amber'
  }

  const toneClass = (type) => {
    if (type === 'happy_hour') return 'wk-tone-green'
    if (type === 'tournament') return 'wk-tone-blue'
    if (type === 'boss_battle') return 'wk-tone-purple'
    return 'wk-tone-amber'
  }

  return (
    <div style={{ padding: '24px 0' }}>
      <div className="wk-hero ev-page-hero">
        <div className="wk-hero-chip">Events</div>
        <h1>Active and upcoming limited-time events</h1>
      </div>

      <div className="slbl" style={{ paddingLeft: 0, marginBottom: 8 }}>ACTIVE EVENTS</div>
      {active.length === 0 ? (
        <div className="pf-card ms-empty">
          <Zap size={38} color="var(--muted2)" />
          <h3>No active events right now</h3>
        </div>
      ) : (
        <div className="ev-list">
          {active.map((event) => (
            <div key={event.id} className={`ev-card active ${toneClass(event.type)}`}>
              <div className="ev-top">
                <span className={badgeClass(event.type)}>{event.name}</span>
                <span className="ev-timer danger">Ends in {fmtTime(new Date(event.endsAt).getTime() - nowTs)}</span>
              </div>
              <div className="gc-name">{event.name}</div>
              <p className="gc-sub">{event.description}</p>
              <div className="ev-reward">{event.reward}</div>
              <button className="btn-dim">Join</button>
            </div>
          ))}
        </div>
      )}

      <div className="slbl" style={{ paddingLeft: 0, marginTop: 18, marginBottom: 8 }}>UPCOMING EVENTS</div>
      <div className="ev-list">
        {upcoming.map((event) => (
          <div key={event.id} className={`ev-card ${toneClass(event.type)}`}>
            <div className="ev-top">
              <span className={badgeClass(event.type)}>{event.name}</span>
              <span className="ev-timer">Starts in {fmtStart(new Date(event.startsAt).getTime() - nowTs)}</span>
            </div>
            <div className="gc-name">{event.name}</div>
            <p className="gc-sub">{event.description}</p>
            <div className="ev-reward">{event.reward}</div>
            {event.type === 'boss_battle' && (
              <div className="ev-progress-wrap">
                <div className="pf-xp-bar">
                  <div
                    className="pf-xp-fill"
                    style={{ width: `${Math.min(100, ((event.communityProgress || 0) / event.communityGoal) * 100)}%` }}
                  />
                </div>
                <div className="st-sub">{(event.communityProgress || 0).toLocaleString()} / {event.communityGoal.toLocaleString()} combined multiplier</div>
              </div>
            )}
            <button className="btn-dim">Notify me</button>
          </div>
        ))}
      </div>
    </div>
  )
}
