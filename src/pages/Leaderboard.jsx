import { useEffect, useState } from 'react'
import { Trophy, Lock } from 'lucide-react'
import { biggestWins, longestStreak, weeklyXP } from '../constants/mockLeaderboard'

const tabs = [
  { id: 'wins', label: 'Biggest Win Today' },
  { id: 'streak', label: 'Longest Streak' },
  { id: 'xp', label: 'Most XP This Week' },
  { id: 'tournament', label: 'Tournament' },
]

const trophyClass = (rank) => (rank === 1 ? 'gold' : rank === 2 ? 'silver' : 'bronze')
const isYou = (name) => String(name).startsWith('You (Player_')
const tier = (level) => {
  if (level <= 10) return 'Rookie'
  if (level <= 25) return 'Regular'
  if (level <= 50) return 'Veteran'
  if (level <= 75) return 'Elite'
  return 'Legend'
}

export default function Leaderboard() {
  const [tab, setTab] = useState('wins')
  const [pulse, setPulse] = useState(0)

  useEffect(() => {
    const id = setInterval(() => {
      // TODO: replace with API polling
      setPulse((v) => v + 1)
    }, 10000)
    return () => clearInterval(id)
  }, [])

  const winsRows = biggestWins
  const streakRows = longestStreak
  const xpRows = weeklyXP

  return (
    <div style={{ padding: '24px 0' }}>
      <div className="wk-hero lb-page-hero">
        <div className="wk-hero-chip">Leaderboard</div>
        <h1>Track the top players in real time</h1>
      </div>

      <div className="wk-tab-row">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={`tl${tab === t.id ? ' on' : ''}${t.id === 'tournament' ? ' lb-lock-tab' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.id === 'tournament' && <Lock size={12} />}
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'wins' && (
        <>
          <div className="st-sub" style={{ marginBottom: 8 }}>Auto-refresh every 10s · tick {pulse}</div>
          <div className="pf-card lb-panel wk-tone-green">
          <div className="btable lb-table lb-5">
          <div className="bth lb-head">
            <span>Rank</span><span>Player</span><span>Game</span><span>Multiplier</span><span>Payout</span>
          </div>
          {winsRows.map((r) => (
            <div key={`${r.player}_${r.rank}`} className={`br lb-row${isYou(r.player) ? ' you' : ''}`}>
              <span>
                {r.rank <= 3 ? <Trophy className={`lb-trophy ${trophyClass(r.rank)}`} size={14} /> : r.rank}
              </span>
              <span className="bu">{r.player}</span>
              <span>{r.game}</span>
              <span><span className="mpill mg">{r.multiplier}</span></span>
              <span style={{ color: 'var(--green)' }}>{r.payout}</span>
            </div>
          ))}
        </div>
        </div>
        </>
      )}

      {tab === 'streak' && (
        <>
          <div className="st-sub" style={{ marginBottom: 8 }}>Auto-refresh every 10s · tick {pulse}</div>
          <div className="pf-card lb-panel wk-tone-blue">
          <div className="btable lb-table lb-5">
          <div className="bth lb-head">
            <span>Rank</span><span>Player</span><span>Streak Days</span><span>Level</span><span>Tier</span>
          </div>
          {streakRows.map((r) => (
            <div key={`${r.player}_${r.rank}`} className={`br lb-row${isYou(r.player) ? ' you' : ''}`}>
              <span>{r.rank <= 3 ? <Trophy className={`lb-trophy ${trophyClass(r.rank)}`} size={14} /> : r.rank}</span>
              <span className="bu">{r.player}</span>
              <span>{r.streakDays}</span>
              <span>Lv {r.level}</span>
              <span className="si-num">{tier(r.level)}</span>
            </div>
          ))}
        </div>
        </div>
        </>
      )}

      {tab === 'xp' && (
        <>
          <div className="st-sub" style={{ marginBottom: 8 }}>Resets Monday</div>
          <div className="pf-card lb-panel wk-tone-purple">
          <div className="btable lb-table lb-4">
            <div className="bth lb-head">
              <span>Rank</span><span>Player</span><span>XP Earned</span><span>Level</span>
            </div>
            {xpRows.map((r) => (
              <div key={`${r.player}_${r.rank}`} className={`br lb-row${isYou(r.player) ? ' you' : ''}`}>
                <span>{r.rank <= 3 ? <Trophy className={`lb-trophy ${trophyClass(r.rank)}`} size={14} /> : r.rank}</span>
                <span className="bu">{r.player}</span>
                <span>{r.xp.toLocaleString('en-US')}</span>
                <span>Lv {r.level}</span>
              </div>
            ))}
          </div>
          </div>
        </>
      )}

      {tab === 'tournament' && (
        <div className="pf-card ms-empty">
          <Lock size={40} color="var(--muted2)" />
          <h3>No active tournament</h3>
          <p>Check Events for upcoming tournaments.</p>
        </div>
      )}
    </div>
  )
}
