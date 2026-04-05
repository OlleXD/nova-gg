import { useEffect, useMemo, useState } from 'react'
import { Crosshair, Trophy, Check } from 'lucide-react'
import useStore from '../store/useStore'

const tabList = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'special', label: 'Special' },
]

const fmtTime = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = String(Math.floor(total / 3600)).padStart(2, '0')
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const s = String(total % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}

const title = (v) => v.charAt(0).toUpperCase() + v.slice(1)

export default function Missions() {
  const dailyMissions = useStore((s) => s.dailyMissions)
  const missionProgress = useStore((s) => s.missionProgress)
  const weeklyMissions = useStore((s) => s.weeklyMissions)
  const weeklyMissionProgress = useStore((s) => s.weeklyMissionProgress)
  const weeklyChestClaimed = useStore((s) => s.weeklyChestClaimed)
  const activeEvents = useStore((s) => s.activeEvents)
  const claimDailyChest = useStore((s) => s.claimDailyChest)
  const claimWeeklyChest = useStore((s) => s.claimWeeklyChest)
  const addToast = useStore((s) => s.addToast)
  const [tab, setTab] = useState('daily')
  const [nowTs, setNowTs] = useState(() => new Date().getTime())

  useEffect(() => {
    const id = setInterval(() => setNowTs(new Date().getTime()), 1000)
    return () => clearInterval(id)
  }, [])

  const midnight = new Date()
  midnight.setHours(24, 0, 0, 0)
  const dailyLeft = midnight.getTime() - nowTs

  const monday = new Date()
  const day = monday.getDay()
  const diff = (8 - day) % 7 || 7
  monday.setDate(monday.getDate() + diff)
  monday.setHours(0, 0, 0, 0)
  const weeklyLeft = monday.getTime() - nowTs
  const weeklyDays = Math.max(0, Math.floor(weeklyLeft / (24 * 60 * 60 * 1000)))
  const weeklyRemainder = weeklyLeft - weeklyDays * 24 * 60 * 60 * 1000

  const dailyRows = (dailyMissions || []).map((m) => {
    const p = missionProgress[m.id] || {}
    const current = Math.min(m.goal, Number(p.progress || 0))
    const done = current >= m.goal
    return { mission: m, current, done, claimed: Boolean(p.claimedToday) }
  })
  const allDailyDone = dailyRows.length === 3 && dailyRows.every((m) => m.done)
  const dailyClaimed = allDailyDone && dailyRows.every((m) => m.claimed)

  const weeklyRows = (weeklyMissions || []).map((m) => {
    const p = weeklyMissionProgress[m.id] || {}
    const current = Math.min(m.goal, Number(p.progress || 0))
    const done = current >= m.goal
    return { mission: m, current, done }
  })
  const allWeeklyDone = weeklyRows.length === 5 && weeklyRows.every((m) => m.done)

  const specialMissions = useMemo(
    () => (activeEvents || []).filter((e) => e.type === 'special').flatMap((e) => e.missions || []),
    [activeEvents]
  )

  const rewardText = (m) => (m.reward === 'xp' ? `${m.amount} XP` : `${m.amount}x ${title(m.reward)}`)
  const rewardClass = (reward) => {
    if (reward === 'epic') return 'st-mission-ico epic'
    if (reward === 'rare') return 'st-mission-ico rare'
    return 'st-mission-ico common'
  }

  const onClaimDaily = () => {
    claimDailyChest()
    addToast('Daily chest claimed! +1 Common, 30% chance +1 Uncommon', 'success')
  }

  const onClaimWeekly = () => {
    claimWeeklyChest()
    addToast('Weekly chest claimed! +1 Rare, 20% chance +1 Epic', 'success')
  }

  return (
    <div style={{ padding: '24px 0' }}>
      <div className="wk-hero ms-page-hero">
        <div className="wk-hero-chip">Missions</div>
        <h1>Complete tasks and claim rewards</h1>
      </div>

      <div className="wk-tab-row">
        {tabList.map((t) => (
          <button key={t.id} className={`tl${tab === t.id ? ' on' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'daily' && (
        <div className="pf-card ms-panel wk-tone-green">
          <div className="pf-card-title">Resets in {fmtTime(dailyLeft)}</div>
          <div className="st-missions">
            {dailyRows.map(({ mission, current, done }) => {
              const pct = Math.min(100, (current / mission.goal) * 100)
              return (
                <div key={mission.id} className={`st-mission-row ms-row${done ? ' done' : ''}`}>
                  <div className={rewardClass(mission.reward)}>
                    {done ? <Check size={14} /> : <Crosshair size={14} />}
                  </div>
                  <div className="st-mission-body">
                    <div className="st-mission-top">
                      <span>{mission.text}</span>
                      <span className="st-mission-prog">{current}/{mission.goal} complete</span>
                    </div>
                    <div className="st-mission-bar">
                      <div className="st-mission-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="st-mission-reward">{rewardText(mission)}</div>
                </div>
              )
            })}
          </div>
          {allDailyDone && !dailyClaimed && (
            <button className="rl-play g st-claim-btn" onClick={onClaimDaily}>Claim daily chest</button>
          )}
          {dailyClaimed && <div className="st-sub" style={{ marginTop: 12 }}>Chest claimed today ✓</div>}
        </div>
      )}

      {tab === 'weekly' && (
        <div className="pf-card ms-panel wk-tone-blue">
          <div className="pf-card-title">Resets in {weeklyDays} days {fmtTime(weeklyRemainder)}</div>
          <div className="st-missions">
            {weeklyRows.map(({ mission, current, done }) => {
              const pct = Math.min(100, (current / mission.goal) * 100)
              return (
                <div key={mission.id} className={`st-mission-row ms-row${done ? ' done' : ''}`}>
                  <div className={rewardClass(mission.reward)}>
                    {done ? <Check size={14} /> : <Trophy size={14} />}
                  </div>
                  <div className="st-mission-body">
                    <div className="st-mission-top">
                      <span>{mission.text}</span>
                      <span className="st-mission-prog">{current}/{mission.goal} complete</span>
                    </div>
                    <div className="st-mission-bar">
                      <div className="st-mission-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="st-mission-reward">{rewardText(mission)}</div>
                </div>
              )
            })}
          </div>
          {allWeeklyDone && !weeklyChestClaimed && (
            <button className="rl-play g st-claim-btn" onClick={onClaimWeekly}>Claim weekly chest</button>
          )}
          {weeklyChestClaimed && <div className="st-sub" style={{ marginTop: 12 }}>Weekly chest claimed ✓</div>}
        </div>
      )}

      {tab === 'special' && (
        <>
          {specialMissions.length === 0 ? (
            <div className="pf-card ms-empty">
              <Trophy size={40} color="var(--muted2)" />
              <h3>No special missions right now</h3>
              <p>Special missions appear during limited-time events. Stay tuned!</p>
            </div>
          ) : (
            <div className="pf-card ms-panel wk-tone-purple">
              <div className="st-missions">
                {specialMissions.map((mission, idx) => (
                  <div key={mission.id || idx} className="st-mission-row ms-row">
                    <div className={rewardClass(mission.reward || 'common')}>
                      <Crosshair size={14} />
                    </div>
                    <div className="st-mission-body">
                      <div className="st-mission-top">
                        <span>{mission.text}</span>
                        <span className="st-mission-prog">{mission.goal || 0} goal</span>
                      </div>
                    </div>
                    <div className="st-mission-reward">{rewardText(mission)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
