import { useState, useRef, useCallback, useEffect } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeftRight } from 'lucide-react'
import useStore from '../../store/useStore'
import {
  playDiceWin,
  playDiceLose,
  playDiceRollStart,
  playDiceSlowRollStart,
  playDiceSlowTick,
} from '../../utils/gameAudio'
import { QUICK_BET_AMOUNTS, addToBetString } from '../../constants/quickBets'

const fmt = (v) => '$' + v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const T_MIN = 2
const T_MAX = 98
const T_RANGE = T_MAX - T_MIN

const REEL_CELL_PX = 64
const REEL_STRIP_CELLS = 80

/** Kortaste tid (höger hjul, index 3) — en enda ease hela vägen, ingen konstant snabb fas */
const SLOW_EASE_BASE_MS = 2400
/** Varje hjul åt vänster tar så här mycket längre tid att landa (stagger) */
const SLOW_EASE_STAGGER_MS = 600
/**
 * easeOutQuint är i princip klar vid u≈0,88–0,92 (siffran ser låst ut). Att vänta till u===1
 * lägger bara till en lång osynlig svans innan land() / vinst-text — därför landar vi tidigare.
 */
const SLOW_LAND_AT_U = 0.9

const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5)

/** Snabbrulle utan slow roll: mjuk interpolation (ingen hackig random-hopp) */
const FAST_ROLL_MS = 1050
const FAST_ROLL_MS_SPRAY = 780

function slowEaseDurationMs(i) {
  return SLOW_EASE_BASE_MS + (3 - i) * SLOW_EASE_STAGGER_MS
}

function endYForDigit(char) {
  const d = parseInt(char, 10)
  if (Number.isNaN(d) || d < 0 || d > 9) return -30 * REEL_CELL_PX
  const finalIdx = 30 + d
  return -finalIdx * REEL_CELL_PX
}

/**
 * Varje hjul rör sig från start till mål med en enda ease-out (snabbt i början, långsammare hela tiden).
 * Höger siffra (index 3) har kortast duration och landar först; vänster tar längst tid.
 */
function SlowRollOdometer({ digits, runId, onLandRef, classNameForIndex }) {
  const stripRefs = [useRef(null), useRef(null), useRef(null), useRef(null)]
  const rafRef = useRef(0)

  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const endY = digits.map((ch) => endYForDigit(ch))
    const extra = () => 16 + Math.floor(Math.random() * 10)
    const startY = endY.map((ey) => ey - extra() * REEL_CELL_PX)

    const land = (i) => {
      onLandRef.current?.(i)
    }

    if (reduce) {
      for (let i = 3; i >= 0; i--) {
        land(i)
        if (stripRefs[i].current) stripRefs[i].current.style.transform = `translate3d(0, ${endY[i]}px, 0)`
      }
      return () => {}
    }

    const landed = [false, false, false, false]
    const y = [...startY]
    const t0 = performance.now()
    let lastTickAt = 0

    const loop = (now) => {
      const elapsed = now - t0

      for (let i = 0; i < 4; i++) {
        const D = slowEaseDurationMs(i)
        const u = Math.min(1, elapsed / D)
        if (landed[i]) {
          y[i] = endY[i]
        } else {
          const e = easeOutQuint(u)
          y[i] = startY[i] + (endY[i] - startY[i]) * e
          if (u >= SLOW_LAND_AT_U) {
            y[i] = endY[i]
            landed[i] = true
            land(i)
          }
        }
        if (stripRefs[i].current) {
          stripRefs[i].current.style.transform = `translate3d(0, ${y[i]}px, 0)`
        }
      }

      /* Index 0 landar sist (längst duration); inga ticks efter den stannat */
      const lastStillSpinning = !landed[0]
      if (lastStillSpinning) {
        const t = Math.min(1, elapsed / 4200)
        const tickIntervalMs = 145 + t * 130
        if (now - lastTickAt >= tickIntervalMs) {
          playDiceSlowTick()
          lastTickAt = now
        }
      }

      if (landed.every(Boolean)) {
        return
      }
      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafRef.current)
  }, [digits, runId])

  const cells = Array.from({ length: REEL_STRIP_CELLS }, (_, i) => (
    <span key={i} className="dc-slow-reel-cell">
      {i % 10}
    </span>
  ))

  return (
    <>
      <span className={classNameForIndex(0)}>
        <span className="dc-slow-reel">
          <span ref={stripRefs[0]} className="dc-slow-reel-strip">
            {cells}
          </span>
        </span>
      </span>
      <span className={classNameForIndex(1)}>
        <span className="dc-slow-reel">
          <span ref={stripRefs[1]} className="dc-slow-reel-strip">
            {cells}
          </span>
        </span>
      </span>
      <span className="dc-odo-dot">.</span>
      <span className={classNameForIndex(2)}>
        <span className="dc-slow-reel">
          <span ref={stripRefs[2]} className="dc-slow-reel-strip">
            {cells}
          </span>
        </span>
      </span>
      <span className={classNameForIndex(3)}>
        <span className="dc-slow-reel">
          <span ref={stripRefs[3]} className="dc-slow-reel-strip">
            {cells}
          </span>
        </span>
      </span>
    </>
  )
}

function DcSwitch({ label, checked, onChange, disabled, hint }) {
  return (
    <div className="dc-switch-item dc-switch-item--compact" title={hint || label}>
      <span className="dc-switch-label">{label}</span>
      <button
        type="button"
        className={`dc-switch ${checked ? 'on' : ''}`}
        onClick={() => !disabled && onChange(!checked)}
        aria-pressed={checked}
        disabled={disabled}
      >
        <span className="dc-switch-track" aria-hidden>
          <span className="dc-switch-knob" />
        </span>
      </button>
    </div>
  )
}

export default function Dice() {
  const balance = useStore((s) => s.balance)
  const addFunds = useStore((s) => s.addFunds)
  const incrementTodayWager = useStore((s) => s.incrementTodayWager)
  const addXP = useStore((s) => s.addXP)
  const getXPMultiplier = useStore((s) => s.getXPMultiplier)
  const updateMissionProgress = useStore((s) => s.updateMissionProgress)
  const applyWinBoosts = useStore((s) => s.applyWinBoosts)
  const applyLossBoosts = useStore((s) => s.applyLossBoosts)

  const [bet, setBet] = useState('10.00')
  const [target, setTarget] = useState(50)
  const [mode, setMode] = useState('under')
  const [multInputFocused, setMultInputFocused] = useState(false)
  const [multInputStr, setMultInputStr] = useState('')
  const [result, setResult] = useState(null)
  const [resultClass, setResultClass] = useState('')
  const [labelText, setLabelText] = useState('')
  const [rolling, setRolling] = useState(false)
  const [history, setHistory] = useState([])
  const [sliderDragging, setSliderDragging] = useState(false)
  const [sprayOn, setSprayOn] = useState(false)
  const [instantRollOn, setInstantRollOn] = useState(false)
  const [slowRollOn, setSlowRollOn] = useState(false)
  const [autoOn, setAutoOn] = useState(false)
  const [autoRunning, setAutoRunning] = useState(false)
  const [autoSpeed, setAutoSpeed] = useState(72)
  const [onWinMode, setOnWinMode] = useState('reset')
  const [onWinMult, setOnWinMult] = useState(2)
  const [onLoseMode, setOnLoseMode] = useState('reset')
  const [onLoseMult, setOnLoseMult] = useState(2)
  const [maxAutoAmount, setMaxAutoAmount] = useState('999999.00')
  const [rollLimit, setRollLimit] = useState('')
  const [autoProfit, setAutoProfit] = useState(0)
  /** Under slow roll: visade siffror (4 st); null = använd resultat som vanligt */
  const [spinDisplay, setSpinDisplay] = useState(null)
  /** Slow roll: vilka positioner (0–3) som redan landat; höger (3) först */
  const [odoSettled, setOdoSettled] = useState([false, false, false, false])

  const sliderRef = useRef(null)
  const dragging = useRef(false)
  const animRef = useRef(null)
  const fastRollRafRef = useRef(null)
  const autoRunningRef = useRef(false)
  const autoNextRef = useRef(null)
  const baseBetRef = useRef(10)
  const autoRollCountRef = useRef(0)
  const cfgRef = useRef({})
  const rollInnerRef = useRef(() => {})
  const slowRollTimersRef = useRef([])
  const slowPendingRef = useRef(null)
  const slowLandRef = useRef(() => {})

  const [slowReelKey, setSlowReelKey] = useState(0)

  const chance = mode === 'under' ? target : 100 - target
  const multiplier = chance > 0 ? 0.96 / (chance / 100) : 0
  const profit = multiplier > 0 ? parseFloat(bet || 0) * multiplier - parseFloat(bet || 0) : 0

  const applyMultiplierFromStr = useCallback(
    (raw) => {
      const m = parseFloat(String(raw).replace(',', '.'))
      if (!Number.isFinite(m) || m <= 0) return
      const chanceVal = 96 / m
      if (mode === 'under') {
        const t = Math.round(chanceVal * 10) / 10
        setTarget(Math.max(T_MIN, Math.min(T_MAX, t)))
      } else {
        const t = Math.round((100 - chanceVal) * 10) / 10
        setTarget(Math.max(T_MIN, Math.min(T_MAX, t)))
      }
    },
    [mode]
  )

  const rollsPerSec = 0.5 + (autoSpeed / 100) * 9.5

  cfgRef.current = {
    autoOn,
    onWinMode,
    onLoseMode,
    onWinMult,
    onLoseMult,
    maxAutoAmount,
    rollLimit,
    autoSpeed,
    mode,
    target,
    multiplier,
    chance,
    slowRollOn,
    sprayOn,
    instantRollOn,
  }

  const stopAuto = useCallback(() => {
    autoRunningRef.current = false
    setAutoRunning(false)
    if (autoNextRef.current) {
      clearTimeout(autoNextRef.current)
      autoNextRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!autoOn) stopAuto()
  }, [autoOn, stopAuto])

  useEffect(() => {
    return () => {
      if (fastRollRafRef.current != null) cancelAnimationFrame(fastRollRafRef.current)
      if (animRef.current) clearTimeout(animRef.current)
      if (autoNextRef.current) clearTimeout(autoNextRef.current)
      slowRollTimersRef.current.forEach(clearTimeout)
      slowRollTimersRef.current = []
    }
  }, [])

  const finalToChars = (finalStr) => {
    const n = parseFloat(finalStr)
    if (Number.isNaN(n)) return ['0', '0', '0', '0']
    const [intPart, decPart = '00'] = n.toFixed(2).split('.')
    const padded = intPart.padStart(2, '0').slice(-2)
    return [padded[0], padded[1], decPart[0], decPart[1]]
  }

  const delayMs = (ms) =>
    new Promise((resolve) => {
      animRef.current = setTimeout(resolve, ms)
    })

  const applyRollOutcome = useCallback(
    (final, b) => {
      slowRollTimersRef.current.forEach(clearTimeout)
      slowRollTimersRef.current = []
      slowPendingRef.current = null

      const c2 = cfgRef.current
      const num = parseFloat(final)
      const isWin = c2.mode === 'under' ? num < c2.target : num > c2.target
      const multEnd = c2.chance > 0 ? 0.96 / (c2.chance / 100) : 0

      let winnings = 0
      let refund = 0
      if (isWin) {
        winnings = applyWinBoosts(b * multEnd)
      } else {
        refund = applyLossBoosts(b)
      }

      const labelText = isWin
        ? `Won ${fmt(winnings)}`
        : refund > 0
          ? `Lost ${fmt(b)} · Shield refund ${fmt(refund)}`
          : `Lost ${fmt(b)}`

      flushSync(() => {
        setResult(final)
        setSpinDisplay(null)
        setResultClass(isWin ? 'win' : 'lose')
        setLabelText(labelText)
        setRolling(false)
      })

      if (isWin) {
        playDiceWin()
        addFunds(winnings)
        updateMissionProgress('dice', 'wins', 1)
      } else {
        playDiceLose()
        if (refund > 0) addFunds(refund)
      }

      setHistory((h) => [{ value: final, win: isWin }, ...h].slice(0, 30))

      if (autoRunningRef.current && c2.autoOn) {
        const delta = isWin ? winnings - b : refund - b
        setAutoProfit((p) => p + delta)
        autoRollCountRef.current += 1

        let limit = Infinity
        const rl = String(c2.rollLimit || '').trim()
        if (rl !== '' && rl !== '∞') {
          const n = parseInt(rl, 10)
          if (Number.isFinite(n) && n > 0) limit = n
        }
        if (Number.isFinite(limit) && autoRollCountRef.current >= limit) {
          stopAuto()
          return
        }

        let nb = b
        if (isWin) {
          nb = c2.onWinMode === 'multiply' ? b * c2.onWinMult : baseBetRef.current
        } else {
          nb = c2.onLoseMode === 'multiply' ? b * c2.onLoseMult : baseBetRef.current
        }
        nb = Math.round(Math.max(0.01, nb) * 100) / 100

        const maxAmt = parseFloat(c2.maxAutoAmount)
        const maxCap = Number.isFinite(maxAmt) && maxAmt > 0 ? maxAmt : Infinity
        if (nb > maxCap) {
          stopAuto()
          return
        }

        const bal = useStore.getState().balance
        const ch = c2.mode === 'under' ? c2.target : 100 - c2.target
        if (nb > bal || nb <= 0 || ch <= 0 || !Number.isFinite(c2.multiplier) || c2.multiplier <= 0) {
          stopAuto()
          return
        }

        const gap = Math.max(160, 580 - (c2.autoSpeed / 100) * 520)
        autoNextRef.current = setTimeout(() => {
          if (!autoRunningRef.current) return
          const s = nb.toFixed(2)
          setBet(s)
          rollInnerRef.current(s)
        }, gap)
      }
    },
    [addFunds, applyWinBoosts, applyLossBoosts, updateMissionProgress, stopAuto]
  )

  const updateTarget = useCallback((clientX) => {
    const el = sliderRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const raw = T_MIN + pct * T_RANGE
    const val = Math.round(raw * 10) / 10
    setTarget(Math.max(T_MIN, Math.min(T_MAX, val)))
  }, [])

  const onPointerDown = (e) => {
    if (rolling) return
    e.preventDefault()
    const track = e.currentTarget
    const pid = e.pointerId
    try {
      track.setPointerCapture(pid)
    } catch {
      /* ignore */
    }

    dragging.current = true
    setSliderDragging(true)
    updateTarget(e.clientX)

    const onMove = (ev) => {
      updateTarget(ev.clientX)
    }
    const onUp = () => {
      dragging.current = false
      setSliderDragging(false)
      try {
        track.releasePointerCapture(pid)
      } catch {
        /* ignore */
      }
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const rollInner = useCallback(
    (overrideBet) => {
      const b = parseFloat(overrideBet ?? bet)
      if (!b || b <= 0 || b > useStore.getState().balance) return
      if (overrideBet === undefined && rolling) return

      const c = cfgRef.current
      const mult = c.chance > 0 ? 0.96 / (c.chance / 100) : 0
      if (mult <= 0) return

      const final = (Math.random() * 100).toFixed(2)
      const useSlow = c.slowRollOn

      addFunds(-b)
      incrementTodayWager(b)
      updateMissionProgress('dice', 'rounds', 1)
      updateMissionProgress('dice', 'wager', b)
      addXP(Math.floor(b * getXPMultiplier()))
      setRolling(true)
      setResultClass('')
      setLabelText('')

      if (c.instantRollOn) {
        setResult(final)
        applyRollOutcome(final, b)
        return
      }

      if (useSlow) {
        const targetChars = finalToChars(final)
        slowRollTimersRef.current.forEach(clearTimeout)
        slowRollTimersRef.current = []
        setOdoSettled([false, false, false, false])
        setSpinDisplay(targetChars)
        slowPendingRef.current = { final, b }
        playDiceSlowRollStart()
        setSlowReelKey((k) => k + 1)
        return
      }

      if (fastRollRafRef.current != null) {
        cancelAnimationFrame(fastRollRafRef.current)
        fastRollRafRef.current = null
      }

      const endVal = parseFloat(final)
      const startVal = (() => {
        const r = result
        if (r != null && r !== undefined && String(r).trim() !== '') {
          const p = parseFloat(r)
          if (Number.isFinite(p)) return Math.max(0, Math.min(100, p))
        }
        return ((c.target - T_MIN) / T_RANGE) * 100
      })()
      const duration = c.sprayOn ? FAST_ROLL_MS_SPRAY : FAST_ROLL_MS
      const t0 = performance.now()
      playDiceRollStart()

      const tick = (now) => {
        const elapsed = now - t0
        const u = Math.min(1, elapsed / duration)
        const e = easeOutQuint(u)
        const v = startVal + (endVal - startVal) * e
        setResult(v.toFixed(2))
        if (u < 1) {
          fastRollRafRef.current = requestAnimationFrame(tick)
        } else {
          fastRollRafRef.current = null
          applyRollOutcome(final, b)
        }
      }

      fastRollRafRef.current = requestAnimationFrame(tick)
    },
    [
      bet,
      rolling,
      result,
      addFunds,
      incrementTodayWager,
      updateMissionProgress,
      addXP,
      getXPMultiplier,
      applyRollOutcome,
    ]
  )

  rollInnerRef.current = rollInner

  const roll = useCallback(() => {
    rollInner()
  }, [rollInner])

  const toggleAutoRun = () => {
    if (!autoOn) return
    const b = parseFloat(bet)
    if (autoRunningRef.current) {
      stopAuto()
      return
    }
    if (!b || b <= 0 || b > balance || chance <= 0 || multiplier <= 0) return
    baseBetRef.current = b
    autoRollCountRef.current = 0
    setAutoProfit(0)
    autoRunningRef.current = true
    setAutoRunning(true)
    rollInner(bet)
  }

  const handlePosPct = ((target - T_MIN) / T_RANGE) * 100

  const dicePosPct = (() => {
    if (result === null || result === undefined) return null
    const n = parseFloat(result)
    if (Number.isNaN(n)) return null
    return Math.max(0, Math.min(100, n))
  })()

  /**
   * Tärnings-chip (samma villkor som i JSX): utan slow roll när dicePosPct finns.
   * Vit slider: alltid när chipet inte syns; när chip syns bara under dragning.
   */
  const diceChipVisible = !slowRollOn && dicePosPct != null
  const showTargetHandle = !diceChipVisible || sliderDragging

  const cap = Math.max(0, Math.round(balance * 100) / 100)
  const betNum = parseFloat(bet) || 0

  const quick = (action) => {
    if (rolling || autoRunning) return
    if (action === 'max') {
      setBet(cap.toFixed(2))
      return
    }
    if (typeof action === 'number' && QUICK_BET_AMOUNTS.includes(action)) {
      setBet(addToBetString(bet, action, cap))
    }
  }

  const clearBet = () => {
    if (rolling || autoRunning) return
    setBet('0.00')
  }

  const halfBet = () => {
    if (rolling || autoRunning) return
    const v = parseFloat(bet) || 0
    setBet(Math.max(0.01, Math.round(v * 0.5 * 100) / 100).toFixed(2))
  }

  const doubleBet = () => {
    if (rolling || autoRunning) return
    const v = parseFloat(bet) || 0
    setBet(Math.max(0.01, Math.min(cap, Math.round(v * 2 * 100) / 100)).toFixed(2))
  }

  const odoChars = (() => {
    if (spinDisplay && spinDisplay.length === 4) {
      return spinDisplay
    }
    if (result === null || result === undefined) {
      return ['0', '0', '0', '0']
    }
    const n = parseFloat(result)
    if (Number.isNaN(n)) return ['0', '0', '0', '0']
    const [intPart, decPart = '00'] = n.toFixed(2).split('.')
    const padded = intPart.padStart(2, '0').slice(-2)
    return [padded[0], padded[1], decPart[0], decPart[1]]
  })()

  const betInvalid = betNum <= 0
  const showBetErr = autoOn && betInvalid

  const handleInstantRollChange = useCallback((v) => {
    setInstantRollOn(v)
    if (v) setSlowRollOn(false)
  }, [])

  const handleSlowRollChange = useCallback((v) => {
    setSlowRollOn(v)
    if (v) setInstantRollOn(false)
  }, [])

  slowLandRef.current = (idx) => {
    /* Sista hjulet (0) byter direkt till resultat — skippar extra setState innan applyRollOutcome */
    if (idx !== 0) {
      setOdoSettled((p) => {
        const n = [...p]
        n[idx] = true
        return n
      })
    }
    if (idx === 0) {
      const p = slowPendingRef.current
      if (p) applyRollOutcome(p.final, p.b)
    }
  }

  return (
    <div className="dc-page-outer">
      <div className="dc-page">
        <div className={`dc-auto-shell${autoOn ? ' dc-auto-shell--open' : ''}`}>
          <div className="dc-game-arena">
            <div className="dc-main-col">
              <div className="dc-wrap">
                <div className="dc-toolbar dc-toolbar--compact dc-toolbar--first">
                  <div className="dc-toolbar-inner">
                    <div className="dc-switch-group dc-switch-group--compact">
                      <DcSwitch label="Spray" checked={sprayOn} onChange={setSprayOn} disabled={rolling && !autoRunning} />
                      <DcSwitch label="Auto" checked={autoOn} onChange={setAutoOn} disabled={rolling && !autoRunning} />
                      <DcSwitch
                        label="Instant"
                        hint="Instant roll"
                        checked={instantRollOn}
                        onChange={handleInstantRollChange}
                        disabled={rolling && !autoRunning}
                      />
                      <DcSwitch
                        label="Slow"
                        hint="Slow roll"
                        checked={slowRollOn}
                        onChange={handleSlowRollChange}
                        disabled={rolling && !autoRunning}
                      />
                    </div>
                  </div>
                </div>

                <div className="dc-top-row">
                <div className="dc-play-block">
                  <div className="dc-field-lbl">Play amount</div>
                  <div className="dc-play-amount-row">
                    <div className="dc-amt-wrap">
                      <span className="dc-coin" aria-hidden />
                      <input
                        className="dc-amt"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={bet}
                        onChange={(e) => setBet(e.target.value)}
                        disabled={rolling || autoRunning}
                      />
                    </div>
                    {(parseFloat(String(bet).replace(/,/g, '')) || 0) > 0 && (
                      <button
                        type="button"
                        className="og-clear-bet-x og-clear-bet-x--h52"
                        onClick={clearBet}
                        disabled={rolling || autoRunning}
                        aria-label="Clear bet"
                      >
                        &times;
                      </button>
                    )}
                  </div>
                  {showBetErr && <div className="dc-bet-err">You must enter a greater value</div>}
                  <div className="dc-quick-row">
                    {QUICK_BET_AMOUNTS.map((n) => (
                      <button key={n} type="button" className="dc-qb" onClick={() => quick(n)} disabled={rolling || autoRunning}>
                        +${n}
                      </button>
                    ))}
                    <button type="button" className="dc-qb" onClick={halfBet} disabled={rolling || autoRunning}>
                      1/2
                    </button>
                    <button type="button" className="dc-qb" onClick={doubleBet} disabled={rolling || autoRunning}>
                      ×2
                    </button>
                    <button type="button" className="dc-qb dc-qb--max" onClick={() => quick('max')} disabled={rolling || autoRunning}>
                      MAX
                    </button>
                  </div>
                </div>
                <div className="dc-profit-box">
                  <div className="dc-field-lbl dc-field-lbl--profit">Profit on win</div>
                  <div className="dc-profit-inner">
                    <span className="dc-coin dc-coin--sm" aria-hidden />
                    <span className="dc-profit-val">{fmt(Math.max(0, profit))}</span>
                  </div>
                </div>
              </div>

              <div className="dc-params-row">
                <div className="dc-param">
                  <div className="dc-field-lbl">Roll {mode === 'under' ? 'under' : 'over'}</div>
                  <div className="dc-param-inline">
                    <button
                      type="button"
                      className="dc-toggle-3d"
                      onClick={() => !rolling && !autoRunning && setMode((m) => (m === 'under' ? 'over' : 'under'))}
                      disabled={rolling || autoRunning}
                      aria-label="Toggle roll under or over"
                    >
                      <ArrowLeftRight size={20} strokeWidth={2.25} />
                    </button>
                    <input
                      className="dc-target-input"
                      type="number"
                      min={T_MIN}
                      max={T_MAX}
                      step="0.1"
                      value={target}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value)
                        if (Number.isNaN(v)) return
                        setTarget(Math.max(T_MIN, Math.min(T_MAX, Math.round(v * 10) / 10)))
                      }}
                      disabled={rolling || autoRunning}
                    />
                  </div>
                </div>
                <div className="dc-param">
                  <div className="dc-field-lbl">Multiplier</div>
                  <div className="dc-param-inline dc-param-inline--mult">
                    <span className="dc-mult-prefix" aria-hidden>
                      ×
                    </span>
                    <input
                      className="dc-target-input dc-mult-input"
                      type="number"
                      min={96 / T_MAX}
                      max={96 / T_MIN}
                      step="0.01"
                      value={multInputFocused ? multInputStr : multiplier > 0 ? multiplier.toFixed(2) : ''}
                      onChange={(e) => setMultInputStr(e.target.value)}
                      onFocus={() => {
                        setMultInputFocused(true)
                        setMultInputStr(multiplier > 0 ? multiplier.toFixed(2) : '')
                      }}
                      onBlur={() => {
                        applyMultiplierFromStr(multInputStr)
                        setMultInputFocused(false)
                      }}
                      disabled={rolling || autoRunning}
                      aria-label="Target multiplier"
                    />
                  </div>
                </div>
                <div className="dc-param">
                  <div className="dc-field-lbl">Win chance</div>
                  <div className="dc-param-readout dc-param-readout--chance">{chance.toFixed(2)}%</div>
                </div>
              </div>

              <div
                className={`dc-slider-card${slowRollOn ? ' dc-slider-card--slots' : ' dc-slider-card--dice-mode'}`}
              >
                {!slowRollOn && (
                  <div className="dc-slider-dice-lane" aria-hidden={dicePosPct == null}>
                    {dicePosPct != null && (
                      <div
                        className={`dc-slider-dice ${resultClass}`}
                        style={{ left: `${dicePosPct}%` }}
                        title={`Roll ${parseFloat(result).toFixed(2)}`}
                      >
                        <div className="dc-slider-dice-brick">
                          <span className="dc-slider-dice-val">{parseFloat(result).toFixed(2)}</span>
                        </div>
                        <span className="dc-slider-dice-arrow" aria-hidden />
                      </div>
                    )}
                  </div>
                )}
                <div
                  className={`dc-slider-wrap${sliderDragging ? ' dragging' : ''}${!slowRollOn ? ' dc-slider-wrap--dice' : ''}`}
                  ref={sliderRef}
                  onPointerDown={onPointerDown}
                  style={{ touchAction: 'none' }}
                >
                  {mode === 'under' ? (
                    <>
                      <div
                        className="dc-slider-zone dc-slider-zone--left dc-slider-win"
                        style={{ left: 0, width: `${handlePosPct}%` }}
                      />
                      <div
                        className="dc-slider-zone dc-slider-zone--right dc-slider-lose"
                        style={{ left: `${handlePosPct}%`, width: `${100 - handlePosPct}%` }}
                      />
                    </>
                  ) : (
                    <>
                      <div
                        className="dc-slider-zone dc-slider-zone--left dc-slider-lose"
                        style={{ left: 0, width: `${handlePosPct}%` }}
                      />
                      <div
                        className="dc-slider-zone dc-slider-zone--right dc-slider-win"
                        style={{ left: `${handlePosPct}%`, width: `${100 - handlePosPct}%` }}
                      />
                    </>
                  )}
                  {showTargetHandle && (
                    <div className="dc-slider-handle" style={{ left: `${handlePosPct}%` }} />
                  )}
                </div>
                <div className="dc-slider-scale">
                  <span>0</span>
                  <span>100</span>
                </div>
                {!slowRollOn && (
                  <div className={`dc-slider-outcome ${resultClass}`} aria-live="polite">
                    {labelText || '\u00a0'}
                  </div>
                )}
              </div>

              {slowRollOn && (
                <div className="dc-result-area">
                  <div className={`dc-odometer${spinDisplay ? ' dc-odometer--slow' : ''}`} aria-live="polite">
                    {spinDisplay ? (
                      <SlowRollOdometer
                        key={slowReelKey}
                        digits={odoChars}
                        runId={slowReelKey}
                        onLandRef={slowLandRef}
                        classNameForIndex={(i) =>
                          `dc-odo-digit ${resultClass}${!odoSettled[i] ? ' dc-odo-spinning' : ''}`
                        }
                      />
                    ) : (
                      <>
                        <span className={`dc-odo-digit ${resultClass}`}>{odoChars[0]}</span>
                        <span className={`dc-odo-digit ${resultClass}`}>{odoChars[1]}</span>
                        <span className="dc-odo-dot">.</span>
                        <span className={`dc-odo-digit ${resultClass}`}>{odoChars[2]}</span>
                        <span className={`dc-odo-digit ${resultClass}`}>{odoChars[3]}</span>
                      </>
                    )}
                  </div>
                  <div className={`dc-result-label ${resultClass}`}>{labelText || '\u00a0'}</div>
                </div>
              )}

              <div className={`dc-roll-wrap${autoOn ? ' dc-roll-wrap--auto' : ''}`}>
                <button
                  type="button"
                  className="dc-roll-btn"
                  onClick={autoOn ? toggleAutoRun : roll}
                  disabled={
                    rolling ||
                    (autoOn
                      ? betInvalid || betNum > balance || chance <= 0 || multiplier <= 0
                      : !betNum || betNum > balance || chance <= 0)
                  }
                >
                  {rolling
                    ? 'Rolling…'
                    : autoOn
                      ? autoRunning
                        ? 'Stop auto'
                        : `Start ${rollsPerSec.toFixed(2)} roll(s) per second`
                      : 'Roll dice'}
                </button>
                {autoOn && (
                  <div className="dc-profit-so-far">
                    <div className="dc-profit-so-far-lbl">Profit so far</div>
                    <div className="dc-profit-so-far-val">{fmt(autoProfit)}</div>
                  </div>
                )}
              </div>

              {history.length > 0 && (
                <div className="dc-hist">
                  {history.map((h, i) => (
                    <span key={i} className={`dc-hpip ${h.win ? 'win' : 'lose'}`}>
                      {h.value}
                    </span>
                  ))}
                </div>
              )}
              </div>
            </div>
          {autoOn && (
            <aside className="dc-auto-sidebar" aria-label="Auto bet settings">
              <div className="dc-auto-block">
                <div className="dc-field-lbl dc-auto-speed-head">
                  <span>Speed</span>
                  <span className="dc-faster">Faster</span>
                </div>
                <input
                  type="range"
                  className="dc-auto-speed"
                  min="0"
                  max="100"
                  value={autoSpeed}
                  onChange={(e) => setAutoSpeed(Number(e.target.value))}
                  disabled={autoRunning}
                />
              </div>

              <div className="dc-auto-block" role="group" aria-label="On win">
                <div className="dc-field-lbl">On win</div>
                <label className="dc-radio-row">
                  <input
                    type="radio"
                    name="dc-onwin"
                    checked={onWinMode === 'multiply'}
                    onChange={() => setOnWinMode('multiply')}
                    disabled={autoRunning}
                  />
                  <span>Multiply by</span>
                  <input
                    type="number"
                    className="dc-auto-num"
                    min="1"
                    step="0.01"
                    value={onWinMult}
                    onChange={(e) => setOnWinMult(Number(e.target.value) || 1)}
                    disabled={autoRunning || onWinMode !== 'multiply'}
                  />
                </label>
                <label className="dc-radio-row">
                  <input
                    type="radio"
                    name="dc-onwin"
                    checked={onWinMode === 'reset'}
                    onChange={() => setOnWinMode('reset')}
                    disabled={autoRunning}
                  />
                  <span>Return to base amount</span>
                </label>
              </div>

              <div className="dc-auto-block" role="group" aria-label="On lose">
                <div className="dc-field-lbl">On lose</div>
                <label className="dc-radio-row">
                  <input
                    type="radio"
                    name="dc-onlose"
                    checked={onLoseMode === 'multiply'}
                    onChange={() => setOnLoseMode('multiply')}
                    disabled={autoRunning}
                  />
                  <span>Multiply by</span>
                  <input
                    type="number"
                    className="dc-auto-num"
                    min="1"
                    step="0.01"
                    value={onLoseMult}
                    onChange={(e) => setOnLoseMult(Number(e.target.value) || 1)}
                    disabled={autoRunning || onLoseMode !== 'multiply'}
                  />
                </label>
                <label className="dc-radio-row">
                  <input
                    type="radio"
                    name="dc-onlose"
                    checked={onLoseMode === 'reset'}
                    onChange={() => setOnLoseMode('reset')}
                    disabled={autoRunning}
                  />
                  <span>Return to base amount</span>
                </label>
              </div>

              <div className="dc-auto-block">
                <div className="dc-field-lbl">Max amount</div>
                <div className="dc-amt-wrap dc-amt-wrap--auto">
                  <span className="dc-coin dc-coin--sm" aria-hidden />
                  <input
                    className="dc-amt"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={maxAutoAmount}
                    onChange={(e) => setMaxAutoAmount(e.target.value)}
                    disabled={autoRunning}
                  />
                </div>
              </div>

              <div className="dc-auto-block">
                <div className="dc-field-lbl">Roll limit</div>
                <input
                  className="dc-auto-limit"
                  type="text"
                  inputMode="numeric"
                  placeholder="∞"
                  value={rollLimit}
                  onChange={(e) => setRollLimit(e.target.value.replace(/[^\d]/g, ''))}
                  disabled={autoRunning}
                  aria-label="Roll limit, empty for unlimited"
                />
              </div>
            </aside>
          )}
          </div>
        </div>
      </div>
    </div>
  )
}
