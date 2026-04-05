import { useState, useRef, useEffect, useCallback } from 'react'
import { Star, Check, Diamond, User } from 'lucide-react'
import useStore from '../../store/useStore'
import { QUICK_BET_AMOUNTS, addToBetString } from '../../constants/quickBets'
import { playRouletteTick, playRouletteStripTick, playRouletteBetClick, playRouletteBetRemove, playRouletteWin } from '../../utils/gameAudio'

const SEQ = ['r','b','r','b','r','b','r','g','b','r','b','r','b','r','b']
const STEP = 71
/** Long strip so the wheel never shows empty space beside the pointer (must match .rl-tile 68px + gap 3px). */
const N_TILES = 480
/** Always leave this many tiles past the landing index toward the end of the strip (fills the right half of the viewport). */
const RIGHT_PAD_TILES = 28
const SEQ_LEN = SEQ.length
/** Extra full pattern repeats (15 tiles each); 4–7 feels balanced on screen */
const MIN_SPIN_LAPS = 4
const MAX_SPIN_LAPS_EXTRA = 3
const MULTS = { r: 2, g: 14, b: 2 }
const LABELS = { r: 'Red', g: 'Green', b: 'Black' }
const BOTS = [
  'CryptoKing','HighRoller','LuckyStar','DiamondHands','MoonBet',
  'AceHigh','BigStack','NeonWin','RiskAce','WhaleFin',
  'GoldRun','BetViper','JackpotJ','StarDust','NovaPro',
]

const fmt = b => '$' + b.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const TileIcon = ({ c }) =>
  c === 'r' ? <Star /> : c === 'g' ? <Check /> : <Diamond />

const HpipIcon = ({ c }) =>
  c === 'r' ? <Star size={13} /> : c === 'g' ? <Check size={13} /> : <Diamond size={13} />

export default function Roulette() {
  const bal = useStore(s => s.balance)
  const addFunds = useStore(s => s.addFunds)
  const incrementTodayWager = useStore(s => s.incrementTodayWager)
  const addXP = useStore(s => s.addXP)
  const getXPMultiplier = useStore(s => s.getXPMultiplier)
  const updateMissionProgress = useStore(s => s.updateMissionProgress)
  const applyWinBoosts = useStore(s => s.applyWinBoosts)
  const applyLossBoosts = useStore(s => s.applyLossBoosts)

  const [, kick] = useState(0)
  const re = useCallback(() => kick(v => v + 1), [])
  const [betAmt, setBetAmt] = useState('0.00')
  const [toastData, setToastData] = useState(null)
  const [fieldFlash, setFieldFlash] = useState(false)

  const balRef = useRef(bal)
  const addFundsRef = useRef(addFunds)
  const betAmtRef = useRef(betAmt)
  const setBetAmtRef = useRef(setBetAmt)
  balRef.current = bal
  addFundsRef.current = addFunds
  betAmtRef.current = betAmt
  setBetAmtRef.current = setBetAmt

  const flashBetField = useCallback(() => {
    setFieldFlash(false)
    requestAnimationFrame(() => setFieldFlash(true))
  }, [])

  const handleBetChange = (e) => {
    const v = e.target.value
    const cap = Math.max(0, Math.round(bal * 100) / 100)
    if (v === '') {
      setBetAmt('')
      return
    }
    const n = parseFloat(v)
    if (Number.isNaN(n)) {
      setBetAmt(v)
      return
    }
    if (n < 0) {
      setBetAmt('0.00')
      return
    }
    if (n > cap) {
      setBetAmt(cap.toFixed(2))
      return
    }
    setBetAmt(v)
  }

  useEffect(() => {
    const cap = Math.max(0, Math.round(bal * 100) / 100)
    const n = parseFloat(betAmt)
    if (betAmt !== '' && !Number.isNaN(n) && n > cap) {
      setBetAmt(cap.toFixed(2))
    }
  }, [bal])

  const onFieldFlashEnd = (e) => {
    if (e.target !== e.currentTarget) return
    setFieldFlash(false)
  }

  const G = useRef({
    phase: 'wait',
    timer: 10,
    bets: { r: [], g: [], b: [] },
    hist: ['r', 'b', 'g', 'r', 'b', 'r', 'r', 'b', 'b', 'r'],
    last: 10,
    stats: { r: 42, g: 7, b: 51 },
    betSeq: 1,
    lastAmt: 10,
    lastUserBets: { r: 0, g: 0, b: 0 },
  })

  const stripEl = useRef(null)
  const wrapEl = useRef(null)
  const tileRefs = useRef([])
  const hotRef = useRef(-1)
  const alive = useRef(true)
  const timerId = useRef(null)
  const rafId = useRef(null)
  const tids = useRef(new Set())

  const tiles = useRef(
    Array.from({ length: N_TILES }, (_, i) => SEQ[i % SEQ.length])
  )

  const later = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      tids.current.delete(id)
      if (alive.current) fn()
    }, ms)
    tids.current.add(id)
    return id
  }, [])

  const clearAll = useCallback(() => {
    if (timerId.current) { clearInterval(timerId.current); timerId.current = null }
    if (rafId.current) { cancelAnimationFrame(rafId.current); rafId.current = null }
    tids.current.forEach(clearTimeout)
    tids.current.clear()
  }, [])

  const centerOf = useCallback((idx, extra = 0) => {
    const w = wrapEl.current?.offsetWidth || 800
    return w / 2 - idx * STEP - 34 - extra
  }, [])

  const fn = useRef({})

  fn.current.startRound = () => {
    if (!alive.current) return
    const g = G.current
    g.phase = 'bet'
    g.timer = 10
    g.bets = { r: [], g: [], b: [] }

    const s = stripEl.current
    if (s) {
      s.style.transition = 'none'
      s.style.transform = `translateX(${centerOf(90)}px)`
      void s.offsetHeight
    }
    wrapEl.current?.classList.remove('spinning')
    tileRefs.current.forEach(el => el?.classList.remove('hot'))
    hotRef.current = -1
    re()

    const t0 = Date.now()
    g._tickBucket = null
    timerId.current = setInterval(() => {
      if (!alive.current) return
      g.timer = Math.max(0, 10 - (Date.now() - t0) / 1000)
      const bucket = g.timer <= 0 ? 0 : Math.ceil(g.timer)
      if (bucket >= 1 && bucket <= 5 && g._tickBucket !== bucket) {
        g._tickBucket = bucket
        playRouletteTick()
      } else if (bucket > 5) {
        g._tickBucket = null
      }
      if (g.timer <= 0) {
        clearInterval(timerId.current)
        timerId.current = null
        fn.current.doSpin()
      }
      re()
    }, 50)

    const nb = 4 + Math.floor(Math.random() * 8)
    const names = [...BOTS].sort(() => Math.random() - 0.5).slice(0, nb)
    names.forEach(name => {
      later(() => {
        if (G.current.phase !== 'bet') return
        const r = Math.random()
        const c = r < 0.44 ? 'r' : r < 0.54 ? 'g' : 'b'
        const a = Math.round((0.5 + Math.random() * 200) * 100) / 100
        G.current.bets[c].push({ name, amt: a, seq: G.current.betSeq++, you: false })
        re()
      }, 300 + Math.random() * 8500)
    })
  }

  fn.current.doSpin = () => {
    if (!alive.current) return
    const g = G.current
    // Save exact player bet distribution for "Last bet".
    const lastUserBets = { r: 0, g: 0, b: 0 }
    ;['r', 'g', 'b'].forEach((c) => {
      const u = g.bets[c].find((b) => b.you)
      if (u) lastUserBets[c] = Math.round(u.amt * 100) / 100
    })
    if (lastUserBets.r + lastUserBets.g + lastUserBets.b > 0) {
      g.lastUserBets = lastUserBets
    }

    g.phase = 'spin'
    re()

    const r = Math.random()
    const winner = r < 1 / 15 ? 'g' : r < 8 / 15 ? 'r' : 'b'

    const cands = []
    for (let i = 118; i <= 205; i++) {
      if (tiles.current[i] === winner) cands.push(i)
    }
    const target = cands[Math.floor(Math.random() * cands.length)]
    const extra = (Math.random() - 0.5) * 36
    // Only ever land on target + n*pattern (forward along the strip). Never use target - n*15:
    // that would end left of the reset position and makes the wheel spin "backwards".
    const maxAllowedIdx = N_TILES - 1 - RIGHT_PAD_TILES
    const maxN = Math.floor((maxAllowedIdx - target) / SEQ_LEN)
    const wantN = MIN_SPIN_LAPS + Math.floor(Math.random() * (MAX_SPIN_LAPS_EXTRA + 1))
    const n = Math.min(Math.max(0, wantN), Math.max(0, maxN))
    const finalIdx = target + n * SEQ_LEN
    const dest = centerOf(finalIdx, extra)
    const dur = Math.min(8.2, Math.max(5.4, 5.2 + n * 0.38 + Math.random() * 0.95))

    wrapEl.current?.classList.add('spinning')

    requestAnimationFrame(() => {
      const s = stripEl.current
      if (s) {
        s.style.transition = `transform ${dur}s cubic-bezier(0.12, 0.8, 0.24, 1)`
        s.style.transform = `translateX(${dest}px)`
      }
    })

    const trackHot = () => {
      if (!alive.current || G.current.phase !== 'spin') return
      const s = stripEl.current
      const w = wrapEl.current
      if (!s || !w) return
      const m = new DOMMatrix(getComputedStyle(s).transform)
      const cw = w.offsetWidth
      const idx = Math.floor((cw / 2 - m.m41) / STEP)
      if (idx !== hotRef.current && idx >= 0 && idx < N_TILES) {
        const prev = hotRef.current
        if (prev >= 0) {
          const lo = Math.min(prev, idx)
          const hi = Math.max(prev, idx)
          const steps = hi - lo
          const maxSteps = 32
          const count = Math.min(steps, maxSteps)
          for (let k = 0; k < count; k++) {
            playRouletteStripTick(k * 0.0028)
          }
        } else {
          playRouletteStripTick(0)
        }
        if (hotRef.current >= 0) tileRefs.current[hotRef.current]?.classList.remove('hot')
        tileRefs.current[idx]?.classList.add('hot')
        hotRef.current = idx
      }
      rafId.current = requestAnimationFrame(trackHot)
    }
    rafId.current = requestAnimationFrame(trackHot)

    later(() => {
      if (rafId.current) { cancelAnimationFrame(rafId.current); rafId.current = null }
      wrapEl.current?.classList.remove('spinning')
      tileRefs.current.forEach(el => el?.classList.remove('hot'))

      g.phase = 'done'
      g.hist = [winner, ...g.hist].slice(0, 10)
      g.last++
      g.stats[winner]++

      const userWins = g.bets[winner].filter(b => b.you)
      const userTotal = userWins.reduce((s, b) => s + b.amt, 0)
      if (userTotal > 0) {
        const payout = applyWinBoosts(Math.round(userTotal * MULTS[winner] * 100) / 100, userTotal)
        addFundsRef.current(payout)
        updateMissionProgress('roulette', 'wins', 1)
        setToastData({ amount: payout, color: winner })
        later(() => setToastData(null), 2500)
        playRouletteWin()
      }
      const userLossTotal = ['r', 'g', 'b']
        .filter((c) => c !== winner)
        .reduce((sum, c) => {
          const u = g.bets[c].find((b) => b.you)
          return sum + (u ? u.amt : 0)
        }, 0)
      if (userLossTotal > 0) {
        const refund = applyLossBoosts(userLossTotal)
        if (refund > 0) addFundsRef.current(refund)
      }
      re()

      later(() => fn.current.startRound(), 1800)
    }, dur * 1000 + 200)
  }

  const placeBet = (color) => {
    const g = G.current
    if (g.phase !== 'bet') return
    const a = parseFloat(betAmtRef.current)
    if (isNaN(a) || a <= 0) return
    if (a > balRef.current) {
      flashBetField()
      return
    }
    addFundsRef.current(-a)
    incrementTodayWager(a)
    updateMissionProgress('roulette', 'rounds', 1)
    updateMissionProgress('roulette', 'wager', a)
    addXP(Math.floor(a * getXPMultiplier()))
    g.lastAmt = a
    const ex = g.bets[color].find(b => b.you)
    if (ex) {
      ex.amt = Math.round((ex.amt + a) * 100) / 100
    } else {
      g.bets[color].push({ name: 'You', amt: a, seq: g.betSeq++, you: true })
    }
    playRouletteBetClick()
    re()
  }

  const removeBet = (color) => {
    const g = G.current
    if (g.phase !== 'bet') return
    const i = g.bets[color].findIndex(b => b.you)
    if (i === -1) return
    addFundsRef.current(g.bets[color][i].amt)
    g.bets[color].splice(i, 1)
    playRouletteBetRemove()
    re()
  }

  const quickBet = (action) => {
    const cap = Math.max(0, Math.round(balRef.current * 100) / 100)
    if (action === 'max') {
      const next = cap
      if (next <= 0) {
        flashBetField()
        return
      }
      setBetAmt(next.toFixed(2))
      return
    }
    if (typeof action === 'number' && QUICK_BET_AMOUNTS.includes(action)) {
      setBetAmt(addToBetString(betAmt, action, cap))
    }
  }

  const applyLastBet = () => {
    const g = G.current
    if (g.phase !== 'bet') return

    const target = g.lastUserBets || { r: 0, g: 0, b: 0 }
    const targetTotal = Math.round((target.r + target.g + target.b) * 100) / 100
    if (targetTotal <= 0) return

    const currentUser = { r: 0, g: 0, b: 0 }
    ;['r', 'g', 'b'].forEach((c) => {
      const u = g.bets[c].find((b) => b.you)
      if (u) currentUser[c] = u.amt
    })
    const currentTotal = Math.round((currentUser.r + currentUser.g + currentUser.b) * 100) / 100
    const available = balRef.current + currentTotal
    if (available < targetTotal) {
      flashBetField()
      return
    }

    // Remove current user bets first.
    ;['r', 'g', 'b'].forEach((c) => {
      g.bets[c] = g.bets[c].filter((b) => !b.you)
    })
    // Place the same distribution as last round.
    ;['r', 'g', 'b'].forEach((c) => {
      if (target[c] > 0) {
        g.bets[c].push({ name: 'You', amt: target[c], seq: g.betSeq++, you: true })
      }
    })

    addFundsRef.current(Math.round((currentTotal - targetTotal) * 100) / 100)
    re()
  }

  useEffect(() => {
    alive.current = true
    const initId = setTimeout(() => {
      if (alive.current) fn.current.startRound()
    }, 80)
    return () => {
      alive.current = false
      clearTimeout(initId)
      clearAll()
    }
  }, [clearAll])

  const g = G.current
  const betting = g.phase === 'bet'

  return (
    <div style={{ padding: '8px 0 16px' }}>
      <div className="rl-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff', letterSpacing: '-0.3px', margin: 0 }}>
            Roulette
          </h1>
          <div className="rl-last100">
            Last {g.last}
            <span className="rl-sn">{g.stats.r}</span><span className="rl-pip r" />
            <span className="rl-sn">{g.stats.g}</span><span className="rl-pip g" />
            <span className="rl-sn">{g.stats.b}</span><span className="rl-pip b" />
          </div>
        </div>
        <div className="rl-hist">
          {g.hist.map((c, i) => (
            <div key={`${g.last}-${i}`} className={`rl-hpip ${c}`}>
              <HpipIcon c={c} />
            </div>
          ))}
        </div>
      </div>

      <div className="rl-strip-wrap" ref={wrapEl}>
        <div className="rl-strip" ref={stripEl}>
          {tiles.current.map((c, i) => (
            <div
              key={i}
              className={`rl-tile ${c}`}
              ref={el => { tileRefs.current[i] = el }}
            >
              <TileIcon c={c} />
            </div>
          ))}
        </div>
        <div className="rl-pointer" />
      </div>

      <div className="rl-timer-section">
        {g.phase === 'bet' ? (
          <>
            <div className="rl-timer-text">
              Rolling in <span>{g.timer.toFixed(2)}s</span>
            </div>
            <div className="rl-progress-track">
              <div
                className="rl-progress-fill"
                style={{ width: `${(g.timer / 10) * 100}%` }}
              />
            </div>
          </>
        ) : g.phase === 'spin' ? (
          <div className="rl-timer-text">Spinning&hellip;</div>
        ) : g.phase === 'done' ? (
          <div className="rl-timer-text">
            Winner:{' '}
            <span style={{
              color: g.hist[0] === 'r' ? '#ef4444' : g.hist[0] === 'g' ? '#22c55e' : '#94a3b8',
            }}>
              {LABELS[g.hist[0]]}
            </span>
          </div>
        ) : null}
      </div>

      <div className="rl-input-card">
        <div className="rl-input-lbl">Bet Amount</div>
        <div className="rl-input-row">
          <div className="rl-field-with-clear">
            <div
              className={`rl-field${fieldFlash ? ' rl-field-flash' : ''}`}
              onAnimationEnd={onFieldFlashEnd}
            >
              <div className="rl-coin">
                <Star size={11} />
              </div>
              <input
                className="rl-amt"
                type="number"
                value={betAmt}
                onChange={handleBetChange}
                placeholder="0.00"
                min="0"
                max={bal}
                step="0.01"
              />
            </div>
            {(parseFloat(String(betAmt).replace(/,/g, '')) || 0) > 0 && (
              <button
                type="button"
                className="og-clear-bet-x"
                onClick={() => setBetAmt('')}
                aria-label="Clear bet amount"
              >
                &times;
              </button>
            )}
          </div>
          <div className="rl-input-tail">
            <div className="rl-qbtns">
              {QUICK_BET_AMOUNTS.map((n) => (
                <button key={n} type="button" className="rl-qb" onClick={() => quickBet(n)}>
                  +${n}
                </button>
              ))}
              <button type="button" className="rl-qb" onClick={() => quickBet('max')}>
                MAX
              </button>
            </div>
            <button type="button" className="rl-last-bet" onClick={applyLastBet} disabled={!betting}>
              Last bet
            </button>
          </div>
        </div>
      </div>

      <div className="rl-bets">
        {['r', 'g', 'b'].map(color => {
          const bets = [...g.bets[color]].sort((a, b) => {
            if (a.you && !b.you) return -1
            if (!a.you && b.you) return 1
            return b.seq - a.seq
          })
          const userBet = bets.find(b => b.you)
          const total = bets.reduce((s, b) => s + b.amt, 0)

          return (
            <div key={color} className={`rl-col${userBet ? ' has-bet' : ''}`}>
              <div className="rl-col-head">
                <div className={`rl-mult ${color}`}>
                  {color === 'g' ? 'Win 14x' : 'Win 2x'}
                </div>
              </div>

              <div className="rl-play-wrap">
                <button
                  className={`rl-play ${color} rl-play-main${userBet && betting ? ' has-remove' : ''}`}
                  disabled={!betting}
                  onClick={() => placeBet(color)}
                >
                  {color === 'r' ? 'Place Red' : color === 'g' ? 'Place Green' : 'Place Black'}
                </button>
                <button
                  className={`rl-play-cancel${userBet && betting ? ' show' : ''}`}
                  disabled={!betting}
                  onClick={() => removeBet(color)}
                >
                  &times;
                </button>
              </div>

              <div className="rl-col-info">
                <span>{bets.length} bet{bets.length !== 1 ? 's' : ''}</span>
                <span className="rl-col-total">{fmt(total)}</span>
              </div>

              <div className="rl-plist">
                {bets.map(bet => (
                  <div key={bet.seq} className={`rl-prow${bet.you ? ' you' : ''} enter`}>
                    <div className="rl-pav"><User size={13} /></div>
                    <span className="rl-pname">{bet.name}</span>
                    <span className="rl-pamt">
                      <span className="rl-pamt-coin" />
                      {fmt(bet.amt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      <div className={`rl-toast${toastData ? ' show' : ''}`}>
        {toastData && (
          <>
            <h3>+{fmt(toastData.amount)}</h3>
            <p>You won on {LABELS[toastData.color]}!</p>
          </>
        )}
      </div>
    </div>
  )
}
