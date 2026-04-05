import { useMemo, useState } from 'react'
import {
  Flame,
  Check,
  X,
  Snowflake,
  Gift,
  Gem,
  Sparkles,
  Circle,
} from 'lucide-react'
import useStore from '../store/useStore'

const MILESTONES = [
  { day: 1, reward: 'Starter' },
  { day: 7, reward: 'Chest' },
  { day: 14, reward: 'Boost' },
  { day: 30, reward: 'Rare drop' },
  { day: 60, reward: 'Epic chance' },
  { day: 100, reward: 'Legend status' },
]

const fmtMoney = (v) => '$' + Number(v || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const requirementForLevel = (level) => {
  if (level <= 10) return 5
  if (level <= 25) return 15
  if (level <= 50) return 40
  if (level <= 75) return 100
  return 250
}

export default function Streak() {
  const streak = useStore((s) => s.streak)
  const level = useStore((s) => s.level)
  const inventory = useStore((s) => s.inventory)
  const dailyMissions = useStore((s) => s.dailyMissions)
  const missionProgress = useStore((s) => s.missionProgress)
  const notifications = useStore((s) => s.notifications)
  const useFreeze = useStore((s) => s.useFreeze)
  const claimDailyChest = useStore((s) => s.claimDailyChest)
  const [toast, setToast] = useState(false)

  const required = requirementForLevel(level)
  const missingToday = Math.max(0, required - (streak.todayWagered || 0))
  const metRequirement = missingToday <= 0

  const totalComponents = inventory.common + inventory.uncommon + inventory.rare + inventory.epic
  const missedCount = (streak.history || []).filter((h) => h.completed === false).length

  const missionRows = (dailyMissions || []).slice(0, 3).map((m) => {
    const entry = missionProgress[m.id] || {}
    const current = Math.min(m.goal || 0, Number(entry.progress || 0))
    const done = current >= (m.goal || 0)
    return { mission: m, current, done }
  })
  const allDone = missionRows.length === 3 && missionRows.every((m) => m.done)

  const recentDrops = useMemo(
    () => notifications.filter((n) => n.type === 'component_drop').slice(0, 5),
    [notifications]
  )

  const rewardLabel = (mission) => {
    if (mission.reward === 'xp') return `${mission.amount} XP`
    return `${mission.amount}× ${mission.reward.charAt(0).toUpperCase() + mission.reward.slice(1)}`
  }

  const rewardClass = (reward) => {
    if (reward === 'epic') return 'st-mission-ico epic'
    if (reward === 'rare') return 'st-mission-ico rare'
    return 'st-mission-ico common'
  }

  const handleClaim = () => {
    if (!allDone) return
    claimDailyChest()
    setToast(true)
    setTimeout(() => setToast(false), 2000)
  }

  return (
    <div style={{ padding: '24px 0' }}>
      <div className="wk-hero st-page-hero">
        <div className="wk-hero-chip">Streak</div>
        <h1>Keep your streak alive every day</h1>
      </div>

      <div className="st-grid">
        <div className="st-left">
          <div className="pf-card st-hero st-shell-card wk-tone-amber">
            <div className="st-hero-top">
              <div className="st-hero-ico">
                <Flame size={20} />
              </div>
              <div>
                <div className="st-hero-val">{streak.currentDays}</div>
                <div className="st-hero-label">day streak</div>
              </div>
              <span className={streak.currentDays > 0 ? 'si-chip' : 'st-badge-broken'}>
                {streak.currentDays > 0 ? 'Active' : 'Broken'}
              </span>
            </div>
            <div className={`st-hero-note${metRequirement ? ' ok' : ''}`}>
              {metRequirement ? 'Requirement met! ✓' : `Need ${fmtMoney(missingToday)} more today`}
            </div>
          </div>

          <div className="pf-card st-shell-card wk-tone-blue">
            <div className="st-day-dots">
              {Array.from({ length: 30 }, (_, i) => {
                const day = i + 1
                const completed = day <= streak.currentDays
                const missed = !completed && day <= streak.currentDays + missedCount
                const isToday = day === streak.currentDays + 1
                return (
                  <div
                    key={day}
                    className={`st-day-dot${completed ? ' done' : ''}${missed ? ' missed' : ''}${isToday ? ' today' : ''}`}
                  >
                    {completed ? <Check size={10} /> : missed ? <X size={10} /> : day}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="pf-card st-shell-card wk-tone-purple">
            <div className="st-milestones">
              {MILESTONES.map((m, i) => {
                const passed = streak.currentDays >= m.day
                const next = !passed && i > 0 ? streak.currentDays < m.day && streak.currentDays >= MILESTONES[i - 1].day : !passed
                return (
                  <div key={m.day} className="st-ms-node-wrap">
                    <div className={`st-ms-node${passed ? ' passed' : ''}${next ? ' next' : ''}`}>
                      {passed ? <Check size={12} /> : <Circle size={12} />}
                    </div>
                    <div className="st-ms-label">{`Day ${m.day} — ${m.reward}`}</div>
                    {i < MILESTONES.length - 1 && (
                      <div className={`st-ms-line${streak.currentDays >= MILESTONES[i + 1].day ? ' on' : ''}`} />
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="st-stats-grid">
            <div className="pf-card st-shell-card wk-tone-green">
              <div className="pf-card-title">Wagered today</div>
              <div className="pf-level-big">{fmtMoney(streak.todayWagered)}</div>
            </div>
            <div className="pf-card st-shell-card wk-tone-green">
              <div className="pf-card-title">Current streak</div>
              <div className="pf-level-big">{streak.currentDays} days</div>
            </div>
            <div className="pf-card st-shell-card wk-tone-blue">
              <div className="pf-card-title">Components earned</div>
              <div className="pf-level-big">{totalComponents}</div>
            </div>
            <div className="pf-card st-shell-card wk-tone-purple">
              <div className="pf-card-title">Level</div>
              <div className="pf-level-big">Lv {level}</div>
            </div>
          </div>

          <div className="pf-card st-freeze st-shell-card wk-tone-blue">
            <div className="st-freeze-head">
              <div className="st-freeze-ico">
                <Snowflake size={18} />
              </div>
              <div>
                <div className="pf-card-title">Freeze tokens</div>
                <div className="st-sub">Protects your streak for 1 missed day</div>
              </div>
            </div>
            <div className="st-freeze-slots">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className={`st-freeze-slot${i < streak.freezeTokens ? ' on' : ''}`}>
                  <Snowflake size={13} />
                </div>
              ))}
            </div>
            <button className="btn-dim st-freeze-btn" onClick={useFreeze} disabled={streak.freezeTokens === 0}>
              Use freeze
            </button>
            <div className="st-sub">Resets every Monday</div>
          </div>

          <div className="pf-card st-shell-card wk-tone-green">
            <div className="pf-card-title">Daily missions</div>
            <div className="st-missions">
              {missionRows.map(({ mission, current }) => {
                const pct = Math.min(100, (current / mission.goal) * 100)
                return (
                  <div key={mission.id} className="st-mission-row">
                    <div className={rewardClass(mission.reward)}>
                      {mission.reward === 'xp' ? <Sparkles size={14} /> : <Gem size={14} />}
                    </div>
                    <div className="st-mission-body">
                      <div className="st-mission-top">
                        <span>{mission.text}</span>
                        <span className="st-mission-prog">{current}/{mission.goal}</span>
                      </div>
                      <div className="st-mission-bar">
                        <div className="st-mission-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="st-mission-reward">{rewardLabel(mission)}</div>
                  </div>
                )
              })}
            </div>
            {allDone && (
              <button className="rl-play g st-claim-btn" onClick={handleClaim}>
                Claim daily chest
              </button>
            )}
          </div>
        </div>

        <div className="st-right">
          <div className={`pf-card st-shell-card wk-tone-green${metRequirement ? ' st-keep-ok' : ''}`}>
            <div className="pf-card-title">Keep your streak</div>
            <div className="pf-level-sub">Today&apos;s requirement: {fmtMoney(required)}</div>
            <div className="pf-xp-bar st-big-bar">
              <div
                className="pf-xp-fill"
                style={{ width: `${Math.min(100, (streak.todayWagered / required) * 100)}%` }}
              />
            </div>
            <div className="st-sub">{fmtMoney(streak.todayWagered)} wagered of {fmtMoney(required)} required</div>
            {metRequirement && <div className="st-requirement-ok">✓ Requirement met!</div>}
          </div>

          <div className="pf-card st-shell-card wk-tone-purple">
            <div className="pf-card-title">Recent drops</div>
            {recentDrops.length === 0 ? (
              <div className="st-sub">Complete missions to earn components</div>
            ) : (
              <div className="st-drops">
                {recentDrops.map((n) => (
                  <div key={n.id} className="st-drop-row">
                    <span className="st-drop-ico"><Gift size={13} /></span>
                    <div>
                      <div className="st-drop-title">
                        {n.amount}× {String(n.componentType || '').charAt(0).toUpperCase() + String(n.componentType || '').slice(1)}
                      </div>
                      <div className="st-sub">from Day {streak.currentDays || 1} streak</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={`pf-toast${toast ? ' show' : ''}`}>Daily chest claimed!</div>
    </div>
  )
}
