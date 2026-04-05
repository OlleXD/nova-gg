import { useState, useCallback, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Ticket, Users, Swords, Bot, Sparkles, ArrowLeft } from 'lucide-react'
import useStore from '../../store/useStore'

const fmt = (v) =>
  '$' + Number(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const CAPACITY_OPTIONS = [5, 10, 25, 50, 100]

const BOT_NAME_POOL = [
  'NovaBot',
  'Rival_X',
  'LuckyAce',
  'ShadowBet',
  'PixelWhale',
  'TurboNick',
  'SilentFold',
  'HighRoller9',
  'ChipHunter',
  'BluffKing',
  'RiverRat',
  'AllInAnna',
]

const MOCK_JOIN_LOBBIES = [
  { id: 'm1', host: 'AceKing', stake: 2, capacity: 10, filled: 7 },
  { id: 'm2', host: 'Whale', stake: 10, capacity: 25, filled: 22 },
  { id: 'm3', host: 'NovaFan', stake: 1, capacity: 5, filled: 4 },
]

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function countToEliminate(remaining) {
  if (remaining <= 1) return 0
  if (remaining <= 4) return 1
  return Math.max(1, Math.min(remaining - 1, Math.ceil((remaining - 1) * 0.27)))
}

let idSeq = 0
function nextId() {
  idSeq += 1
  return `p-${idSeq}`
}

function makeBotName() {
  return BOT_NAME_POOL[Math.floor(Math.random() * BOT_NAME_POOL.length)] + '_' + Math.floor(100 + Math.random() * 900)
}

export default function Raffle() {
  const nav = useNavigate()
  const balance = useStore((s) => s.balance)
  const addFunds = useStore((s) => s.addFunds)
  const username = useStore((s) => s.username)

  const [phase, setPhase] = useState('menu')
  const [capacity, setCapacity] = useState(10)
  const [stake, setStake] = useState('5')
  const [stakeNum, setStakeNum] = useState(5)
  const [players, setPlayers] = useState([])
  const [targetCapacity, setTargetCapacity] = useState(10)
  const [entryLocked, setEntryLocked] = useState(0)
  const [survivors, setSurvivors] = useState([])
  const [round, setRound] = useState(1)
  const [eliminatingIds, setEliminatingIds] = useState(() => new Set())
  const [result, setResult] = useState(null)
  const [announce, setAnnounce] = useState('')
  const timersRef = useRef([])

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
  }, [])

  useEffect(() => () => clearTimers(), [clearTimers])

  const resetToMenu = useCallback(() => {
    clearTimers()
    setPhase('menu')
    setPlayers([])
    setSurvivors([])
    setRound(1)
    setEliminatingIds(new Set())
    setResult(null)
    setAnnounce('')
    setEntryLocked(0)
  }, [clearTimers])

  const refundIfLobby = useCallback(() => {
    if (phase === 'lobby' && entryLocked > 0) {
      addFunds(entryLocked)
      setEntryLocked(0)
    }
  }, [phase, entryLocked, addFunds])

  const leaveLobby = useCallback(() => {
    refundIfLobby()
    resetToMenu()
  }, [refundIfLobby, resetToMenu])

  const startCreate = useCallback(() => {
    setPhase('create')
    setCapacity(10)
    setStake('5')
    setStakeNum(5)
  }, [])

  const parseStake = () => {
    const n = parseFloat(String(stake).replace(',', '.'))
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0
  }

  const createLobby = useCallback(() => {
    const s = parseStake()
    if (s <= 0 || s > balance) return
    addFunds(-s)
    setEntryLocked(s)
    setStakeNum(s)
    setTargetCapacity(capacity)
    setPlayers([{ id: nextId(), name: username, isBot: false, isYou: true }])
    setPhase('lobby')
  }, [capacity, stake, balance, addFunds, username])

  const fillWithBots = useCallback(() => {
    setPlayers((prev) => {
      const need = targetCapacity - prev.length
      if (need <= 0) return prev
      const bots = []
      for (let i = 0; i < need; i++) {
        bots.push({ id: nextId(), name: makeBotName(), isBot: true, isYou: false })
      }
      return [...prev, ...bots]
    })
  }, [targetCapacity])

  const startRaffle = useCallback(() => {
    if (players.length < 2) return
    clearTimers()
    const pot = stakeNum * players.length
    const initial = shuffle(players.map((p) => ({ ...p })))
    setSurvivors(initial)
    setRound(1)
    setPhase('play')
    setAnnounce(`🎯 Raffle started • ${fmt(pot)} pot • ${players.length} players in`)

    const potTotal = stakeNum * players.length
    let userOutRound = null

    const schedule = (fn, ms) => {
      const id = setTimeout(fn, ms)
      timersRef.current.push(id)
    }

    const getEliminationMessage = (remaining, eliminated) => {
      if (remaining === 1) {
        return `🏆 WINNER CROWNED!`
      }
      if (eliminated === 1) {
        return `⚡ 1 player eliminated • ${remaining} still in`
      }
      return `💥 ${eliminated} players eliminated • ${remaining} survivors left`
    }

    const finish = (winner) => {
      clearTimers()
      setEliminatingIds(new Set())
      setAnnounce('')
      if (winner?.isYou) addFunds(potTotal)
      setResult({
        winner,
        pot: potTotal,
        youWon: !!winner?.isYou,
        eliminatedYouRound: userOutRound,
      })
      setPhase('end')
    }

    const run = (current, rnd) => {
      if (current.length <= 1) {
        finish(current[0])
        return
      }

      const k = countToEliminate(current.length)
      if (k <= 0) {
        finish(current[0])
        return
      }

      const indices = shuffle(current.map((_, i) => i)).slice(0, k)
      const toRemove = new Set(indices.map((i) => current[i].id))
      const nextLength = current.length - k
      
      setEliminatingIds(toRemove)
      setAnnounce(`Round ${rnd} • Selecting ${k} to eliminate...`)
      setRound(rnd)

      schedule(() => {
        setAnnounce(getEliminationMessage(nextLength, k))
      }, 600)

      schedule(() => {
        const next = current.filter((p) => !toRemove.has(p.id))
        const youId = current.find((p) => p.isYou)?.id
        if (youId && toRemove.has(youId) && userOutRound == null) {
          userOutRound = rnd
        }
        setEliminatingIds(new Set())
        setSurvivors(next)

        if (next.length <= 1) {
          schedule(() => finish(next[0]), 800)
          return
        }

        schedule(() => run(next, rnd + 1), 1200)
      }, 1600)
    }

    schedule(() => run(initial, 1), 700)
  }, [players, stakeNum, addFunds, clearTimers])

  const joinMockLobby = useCallback(
    (lobby) => {
      const s = lobby.stake
      if (s > balance) return
      addFunds(-s)
      setEntryLocked(s)
      setStake(String(s))
      setStakeNum(s)
      setTargetCapacity(lobby.capacity)
      const human = { id: nextId(), name: username, isBot: false, isYou: true }
      const row = [human]
      for (let i = 0; i < lobby.filled; i++) {
        row.push({ id: nextId(), name: makeBotName(), isBot: true, isYou: false })
      }
      while (row.length < lobby.capacity) {
        row.push({ id: nextId(), name: makeBotName(), isBot: true, isYou: false })
      }
      setPlayers(row)
      setPhase('lobby')
    },
    [balance, addFunds, username]
  )

  return (
    <div className="rf-page">
      <div className="rf-head">
        <button type="button" className="rf-back" onClick={() => nav('/')} aria-label="Back to lobby">
          <ArrowLeft size={18} />
          Lobby
        </button>
        <div className="rf-head-mid">
          <div className="rf-eyebrow">
            <Ticket size={14} strokeWidth={2.5} aria-hidden />
            PVP · Raffle
          </div>
          <h1 className="rf-title">Raffle</h1>
          <p className="rf-sub">Everyone pays the same stake. Last player standing wins the full pot.</p>
        </div>
        <div className="rf-bal">
          <span className="rf-bal-lbl">Balance</span>
          <span className="rf-bal-val">{fmt(balance)}</span>
        </div>
      </div>

      {phase === 'menu' && (
        <div className="rf-menu-grid">
          <button type="button" className="rf-mode-card rf-mode-card--create" onClick={startCreate}>
            <span className="rf-mode-glow" aria-hidden />
            <Sparkles className="rf-mode-ico" size={28} strokeWidth={2} aria-hidden />
            <span className="rf-mode-title">Create lobby</span>
            <span className="rf-mode-desc">Set size & stake, wait for players or fill with bots.</span>
          </button>
          <button type="button" className="rf-mode-card rf-mode-card--join" onClick={() => setPhase('join')}>
            <span className="rf-mode-glow" aria-hidden />
            <Users className="rf-mode-ico" size={28} strokeWidth={2} aria-hidden />
            <span className="rf-mode-title">Join lobby</span>
            <span className="rf-mode-desc">Pick an open table and jump in.</span>
          </button>
        </div>
      )}

      {phase === 'create' && (
        <div className="rf-panel">
          <h2 className="rf-panel-title">Create lobby</h2>
          <div className="rf-field">
            <label className="rf-label">Players (max)</label>
            <div className="rf-chips">
              {CAPACITY_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`rf-chip${capacity === n ? ' on' : ''}`}
                  onClick={() => setCapacity(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="rf-field">
            <label className="rf-label" htmlFor="rf-stake">
              Stake per player
            </label>
            <div className="rf-stake-row">
              <span className="rf-dollar">$</span>
              <input
                id="rf-stake"
                className="rf-stake-input"
                type="number"
                min="0.01"
                step="0.01"
                value={stake}
                onChange={(e) => {
                  setStake(e.target.value)
                  const v = parseFloat(e.target.value.replace(',', '.'))
                  if (Number.isFinite(v)) setStakeNum(Math.round(v * 100) / 100)
                }}
              />
            </div>
          </div>
          <p className="rf-hint">You pay the stake now to reserve your seat. Pot = stake × players when the raffle starts.</p>
          <div className="rf-actions">
            <button type="button" className="btn-dim" onClick={() => setPhase('menu')}>
              Back
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={parseStake() <= 0 || parseStake() > balance}
              onClick={createLobby}
            >
              Create & pay {fmt(parseStake())}
            </button>
          </div>
        </div>
      )}

      {phase === 'join' && (
        <div className="rf-panel">
          <h2 className="rf-panel-title">Open lobbies</h2>
          <ul className="rf-lobby-list">
            {MOCK_JOIN_LOBBIES.map((L) => (
              <li key={L.id} className="rf-lobby-row">
                <div>
                  <div className="rf-lobby-host">{L.host}</div>
                  <div className="rf-lobby-meta">
                    {L.filled} seated · room {L.capacity} · {fmt(L.stake)} each
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={L.stake > balance}
                  onClick={() => joinMockLobby(L)}
                >
                  Join {fmt(L.stake)}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn-dim rf-full" onClick={() => setPhase('menu')}>
            Back
          </button>
        </div>
      )}

      {phase === 'lobby' && (
        <div className="rf-panel rf-panel--wide">
          <div className="rf-lobby-bar">
            <div>
              <h2 className="rf-panel-title">Lobby</h2>
              <p className="rf-lobby-potline">
                Stake {fmt(stakeNum)} · Target {targetCapacity} · Pot if full {fmt(stakeNum * targetCapacity)}
              </p>
            </div>
            <div className="rf-lobby-actions">
              <button type="button" className="btn-dim" onClick={leaveLobby}>
                Leave (refund)
              </button>
              <button type="button" className="rf-bot-btn" onClick={fillWithBots}>
                <Bot size={16} aria-hidden />
                Fill with bots
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={players.length < 2}
                onClick={startRaffle}
              >
                <Swords size={16} aria-hidden />
                Start raffle
              </button>
            </div>
          </div>
          <div className="rf-slot-grid">
            {Array.from({ length: targetCapacity }).map((_, i) => {
              const p = players[i]
              return (
                <div
                  key={i}
                  className={`rf-slot${p ? ' filled' : ''}${p?.isYou ? ' you' : ''}${p?.isBot ? ' bot' : ''}`}
                >
                  {p ? (
                    <>
                      <span className="rf-slot-name">{p.name}</span>
                      {p.isYou && <span className="rf-slot-tag">You</span>}
                      {p.isBot && <span className="rf-slot-tag">Bot</span>}
                    </>
                  ) : (
                    <span className="rf-slot-open">Open</span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {(phase === 'play' || phase === 'end') && (
        <div className="rf-panel rf-panel--wide">
          {announce && (
            <div className="rf-announce" role="status" aria-live="polite">
              {announce}
            </div>
          )}
          {phase === 'play' && (
            <div className="rf-round-bar">
              <span className="rf-round-pill">Round {round}</span>
              <span className="rf-survivors">
                {survivors.length} left · Pot {fmt(stakeNum * players.length)}
              </span>
            </div>
          )}
          <div className="rf-slot-grid rf-slot-grid--play">
            {phase === 'play' &&
              survivors.map((p) => (
                <div
                  key={p.id}
                  className={`rf-slot filled${p.isYou ? ' you' : ''}${p.isBot ? ' bot' : ''}${
                    eliminatingIds.has(p.id) ? ' out' : ''
                  }`}
                >
                  <span className="rf-slot-name">{p.name}</span>
                  {p.isYou && <span className="rf-slot-tag">You</span>}
                  {eliminatingIds.has(p.id) && <span className="rf-slot-tag rf-slot-tag--out">Out</span>}
                </div>
              ))}
          </div>

          {phase === 'end' && result && (
            <div className={`rf-result${result.youWon ? ' win' : ''}`}>
              {result.youWon ? (
                <>
                  <div className="rf-result-title">You won the raffle</div>
                  <div className="rf-result-pot">+{fmt(result.pot)}</div>
                </>
              ) : result.eliminatedYouRound != null ? (
                <>
                  <div className="rf-result-title">You were eliminated · round {result.eliminatedYouRound}</div>
                  <div className="rf-result-sub">Winner: {result.winner?.name ?? '—'}</div>
                </>
              ) : (
                <>
                  <div className="rf-result-title">Finished</div>
                  <div className="rf-result-name">{result.winner?.name}</div>
                </>
              )}
              <button type="button" className="btn-primary rf-full" onClick={resetToMenu}>
                Back to menu
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
