import { useState, useRef, useEffect, useCallback } from 'react'
import useStore from '../../store/useStore'
import { QUICK_BET_AMOUNTS, addToBetString } from '../../constants/quickBets'
import { playCrashBetLock, playCrashLaunch, playCrashCash, playCrashImpact } from '../../utils/gameAudio'

const fmt = (val) => '$' + val.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const genCrashPoint = () => Math.max(1, 0.96 / Math.random())
const BET_SECONDS = 10
/** Higher = multiplier climbs faster from the first second (exponential curve). */
const CRASH_EXP_COEFF = 0.14

/** Map game time + multiplier to canvas coords (curve goes up-right from bottom-left). */
function pointToXY(points, i, pad, w, h, maxT, maxM) {
  const p = points[i]
  const px = pad + (p.t / maxT) * (w - pad * 2)
  const py = h - pad - ((p.m - 1) / Math.max(maxM - 1, 0.001)) * (h - pad * 2)
  return { x: px, y: py }
}

/** Larger rocket: metallic body, fins, window, layered exhaust. Local +Y = rear / flame. */
function drawRocket(ctx, x, y, angleRad) {
  const s = 2.35
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angleRad)
  ctx.scale(s, s)

  const drawFin = (side) => {
    const sign = side
    ctx.beginPath()
    ctx.moveTo(sign * 7, 5)
    ctx.lineTo(sign * 13, 16)
    ctx.lineTo(sign * 8.5, 12)
    ctx.lineTo(sign * 7, 8)
    ctx.closePath()
    const g = ctx.createLinearGradient(sign * 13, 5, sign * 7, 16)
    g.addColorStop(0, '#94a3b8')
    g.addColorStop(0.5, '#475569')
    g.addColorStop(1, '#1e293b')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)'
    ctx.lineWidth = 0.65
    ctx.stroke()
  }

  ctx.shadowColor = 'rgba(251, 146, 60, 0.55)'
  ctx.shadowBlur = 12
  ctx.beginPath()
  ctx.moveTo(-6, 13)
  ctx.quadraticCurveTo(0, 34, 6, 13)
  ctx.lineTo(3.5, 13)
  ctx.quadraticCurveTo(0, 24, -3.5, 13)
  ctx.closePath()
  const outerFlame = ctx.createLinearGradient(0, 13, 0, 32)
  outerFlame.addColorStop(0, 'rgba(255, 220, 120, 0.95)')
  outerFlame.addColorStop(0.45, 'rgba(255, 130, 50, 0.75)')
  outerFlame.addColorStop(1, 'rgba(255, 60, 20, 0)')
  ctx.fillStyle = outerFlame
  ctx.fill()

  ctx.shadowBlur = 6
  ctx.beginPath()
  ctx.moveTo(-3, 13)
  ctx.lineTo(0, 28)
  ctx.lineTo(3, 13)
  ctx.fillStyle = 'rgba(255, 250, 200, 0.95)'
  ctx.fill()

  ctx.shadowBlur = 0

  drawFin(-1)
  drawFin(1)

  ctx.beginPath()
  ctx.moveTo(0, -22)
  ctx.bezierCurveTo(-5, -18, -8.5, -6, -8.5, 6)
  ctx.lineTo(-8.5, 11)
  ctx.quadraticCurveTo(-6, 13, 0, 13)
  ctx.quadraticCurveTo(6, 13, 8.5, 11)
  ctx.lineTo(8.5, 6)
  ctx.bezierCurveTo(8.5, -6, 5, -18, 0, -22)
  ctx.closePath()
  const hull = ctx.createLinearGradient(-9, -22, 9, 14)
  hull.addColorStop(0, '#f1f5f9')
  hull.addColorStop(0.15, '#e2e8f0')
  hull.addColorStop(0.45, '#cbd5e1')
  hull.addColorStop(0.72, '#94a3b8')
  hull.addColorStop(1, '#64748b')
  ctx.fillStyle = hull
  ctx.fill()
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.85)'
  ctx.lineWidth = 1.25
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(-2, -20)
  ctx.quadraticCurveTo(-1, -14, -1.5, -8)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
  ctx.lineWidth = 1.1
  ctx.lineCap = 'round'
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(-7, -2)
  ctx.lineTo(7, -2)
  ctx.lineTo(7, 1)
  ctx.lineTo(-7, 1)
  ctx.closePath()
  ctx.fillStyle = 'rgba(34, 197, 94, 0.35)'
  ctx.fill()

  ctx.beginPath()
  ctx.ellipse(0, -8, 3.2, 4.2, 0, 0, Math.PI * 2)
  const win = ctx.createRadialGradient(-1, -9, 0, 0, -8, 5)
  win.addColorStop(0, 'rgba(56, 189, 248, 0.95)')
  win.addColorStop(0.55, 'rgba(14, 165, 233, 0.65)')
  win.addColorStop(1, 'rgba(12, 74, 110, 0.85)')
  ctx.fillStyle = win
  ctx.fill()
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)'
  ctx.lineWidth = 0.6
  ctx.stroke()

  ctx.beginPath()
  ctx.ellipse(-0.8, -9.5, 1, 1.2, -0.3, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
  ctx.fill()

  ctx.beginPath()
  ctx.ellipse(0, 12.2, 6, 1.8, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.9)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)'
  ctx.fill()

  ctx.restore()
}

export default function Crash() {
  const balance = useStore((s) => s.balance)
  const addFunds = useStore((s) => s.addFunds)
  const incrementTodayWager = useStore((s) => s.incrementTodayWager)
  const addXP = useStore((s) => s.addXP)
  const getXPMultiplier = useStore((s) => s.getXPMultiplier)
  const updateMissionProgress = useStore((s) => s.updateMissionProgress)
  const applyWinBoosts = useStore((s) => s.applyWinBoosts)
  const applyLossBoosts = useStore((s) => s.applyLossBoosts)

  const addFundsRef = useRef(addFunds)
  addFundsRef.current = addFunds

  const [, kick] = useState(0)
  const re = useCallback(() => kick((v) => v + 1), [])

  const [bet, setBet] = useState('')
  const [roundPhase, setRoundPhase] = useState('bet')
  const [betTimer, setBetTimer] = useState(BET_SECONDS)
  const [cashedOut, setCashedOut] = useState(false)
  const [mult, setMult] = useState(1)
  const [statusText, setStatusText] = useState('')
  const [statusClass, setStatusClass] = useState('')
  const [overlayClass, setOverlayClass] = useState('')
  const [hist, setHist] = useState([])
  const [lockedBet, setLockedBet] = useState(null)
  /** Empty = no auto cash; otherwise target multiplier. */
  const [autoCashMult, setAutoCashMult] = useState('')

  const lockedBetRef = useRef(null)
  const canvasRef = useRef(null)
  const gameRef = useRef({
    phase: 'idle',
    crashAt: 1,
    startTime: 0,
    raf: null,
    bet: 0,
    autoCashAt: null,
    mult: 1,
    points: [],
    userCashed: false,
    cashOutIndex: -1,
    cashOutMult: 1,
  })

  const timerIdRef = useRef(null)
  const roundIdRef = useRef(0)
  const alive = useRef(true)
  const tids = useRef(new Set())
  const cashOutFnRef = useRef(() => {})

  const later = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      tids.current.delete(id)
      if (alive.current) fn()
    }, ms)
    tids.current.add(id)
    return id
  }, [])

  const clearAllTimers = useCallback(() => {
    if (timerIdRef.current) {
      clearInterval(timerIdRef.current)
      timerIdRef.current = null
    }
    tids.current.forEach(clearTimeout)
    tids.current.clear()
  }, [])

  const drawGrid = useCallback((ctx, w, h) => {
    ctx.fillStyle = '#0f1520'
    ctx.fillRect(0, 0, w, h)

    ctx.strokeStyle = 'rgba(255,255,255,0.04)'
    ctx.lineWidth = 1
    const step = 40
    for (let x = step; x < w; x += step) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
  }, [])

  const drawScene = useCallback(
    (ctx, w, h, points, crashed, userCashed, cashOutIndex) => {
      drawGrid(ctx, w, h)
      if (points.length < 2) return

      const pad = 40
      const maxT = Math.max(points[points.length - 1].t, 0.001)
      const maxM = Math.max(points[points.length - 1].m, gameRef.current.crashAt, 2)

      ctx.beginPath()
      const fill = ctx.createLinearGradient(0, 0, 0, h)
      fill.addColorStop(0, crashed ? 'rgba(239,68,68,0.08)' : 'rgba(34,197,94,0.08)')
      fill.addColorStop(1, 'rgba(0,0,0,0)')
      for (let i = 0; i < points.length; i++) {
        const { x, y } = pointToXY(points, i, pad, w, h, maxT, maxM)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      const bx = pad + (w - pad * 2)
      ctx.lineTo(bx, h - pad)
      ctx.lineTo(pad, h - pad)
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()

      const strokeSegment = (from, to, color, glow) => {
        if (from >= to) return
        ctx.beginPath()
        ctx.strokeStyle = color
        ctx.lineWidth = 3
        ctx.shadowColor = glow
        ctx.shadowBlur = 12
        for (let i = from; i <= to; i++) {
          const { x, y } = pointToXY(points, i, pad, w, h, maxT, maxM)
          if (i === from) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
        ctx.shadowBlur = 0
      }

      if (userCashed && cashOutIndex >= 0 && cashOutIndex < points.length - 1) {
        strokeSegment(0, cashOutIndex, '#22c55e', 'rgba(34,197,94,0.4)')
        strokeSegment(cashOutIndex, points.length - 1, '#fbbf24', 'rgba(251,191,36,0.45)')
      } else {
        strokeSegment(
          0,
          points.length - 1,
          crashed ? '#ef4444' : '#22c55e',
          crashed ? 'rgba(239,68,68,0.4)' : 'rgba(34,197,94,0.4)'
        )
      }

      const last = points.length - 1
      const { x: hx, y: hy } = pointToXY(points, last, pad, w, h, maxT, maxM)
      let angle = -Math.PI / 2
      if (last >= 1) {
        const { x: px, y: py } = pointToXY(points, last - 1, pad, w, h, maxT, maxM)
        angle = Math.atan2(hy - py, hx - px)
      }
      drawRocket(ctx, hx, hy, angle + Math.PI / 2)
    },
    [drawGrid]
  )

  const performCashOut = useCallback(() => {
    const g = gameRef.current
    if (g.phase !== 'flying' || g.userCashed || g.bet <= 0) return

    g.userCashed = true
    g.cashOutIndex = g.points.length - 1
    g.cashOutMult = g.mult
    const winnings = applyWinBoosts(g.bet * g.mult, g.bet)
    addFundsRef.current(winnings)
    playCrashCash()
    updateMissionProgress('crash', 'wins', 1)
    if (g.mult >= 3) updateMissionProgress('crash', 'mult', 1)

    setCashedOut(true)
    setOverlayClass('cashed')
    setStatusText(`Cashed out ${fmt(winnings)} @ ${g.mult.toFixed(2)}x — rocket flying…`)
    setStatusClass('cashed')

    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      drawScene(ctx, canvas.width, canvas.height, g.points, false, true, g.cashOutIndex)
    }
    re()
  }, [drawScene, re, updateMissionProgress])

  useEffect(() => {
    cashOutFnRef.current = performCashOut
  }, [performCashOut])

  const tick = useCallback(() => {
    const g = gameRef.current
    if (g.phase !== 'flying') return

    const elapsed = (performance.now() - g.startTime) / 1000
    const m = Math.exp(CRASH_EXP_COEFF * elapsed)
    g.mult = m
    g.points.push({ t: elapsed, m })
    setMult(m)

    if (g.bet > 0 && !g.userCashed && g.autoCashAt != null && m >= g.autoCashAt) {
      cashOutFnRef.current()
    }

    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      const w = canvas.width
      const h = canvas.height
      drawScene(ctx, w, h, g.points, false, g.userCashed, g.cashOutIndex)
    }

    if (m >= g.crashAt) {
      g.phase = 'crashed'
      const lostStake = g.bet > 0 && !g.userCashed
      playCrashImpact(lostStake)
      setRoundPhase('crashed')
      setMult(g.crashAt)
      setOverlayClass('crashed')
      const won = g.userCashed
      if (g.bet > 0) {
        if (won) {
          setStatusText(
            `Cashed ${fmt(g.bet * g.cashOutMult)} @ ${g.cashOutMult.toFixed(2)}x · crashed @ ${g.crashAt.toFixed(2)}x`
          )
          setStatusClass('cashed')
        } else {
          const refund = applyLossBoosts(g.bet)
          if (refund > 0) addFundsRef.current(refund)
          setStatusText(`CRASHED @ ${g.crashAt.toFixed(2)}x`)
          setStatusClass('crashed')
        }
      } else {
        setStatusText(`CRASHED @ ${g.crashAt.toFixed(2)}x`)
        setStatusClass('crashed')
      }
      setHist((prev) => [{ val: g.crashAt, cashed: won && g.bet > 0 }, ...prev].slice(0, 20))

      if (canvas) {
        const ctx = canvas.getContext('2d')
        drawScene(ctx, canvas.width, canvas.height, g.points, true, g.userCashed, g.cashOutIndex)
      }

      later(() => {
        g.phase = 'idle'
        g.points = []
        g.userCashed = false
        g.cashOutIndex = -1
        g.cashOutMult = 1
        g.bet = 0
        g.autoCashAt = null
        setCashedOut(false)
        setMult(1)
        setOverlayClass('')
        setStatusText('')
        setStatusClass('')
        const c = canvasRef.current
        if (c) {
          const ctx = c.getContext('2d')
          drawGrid(ctx, c.width, c.height)
        }
        startBetPhaseRef.current()
      }, 2800)
      return
    }

    g.raf = requestAnimationFrame(tick)
  }, [drawScene, drawGrid, later])

  const startBetPhaseRef = useRef(() => {})

  const startBetPhase = useCallback(() => {
    if (!alive.current) return
    if (timerIdRef.current) {
      clearInterval(timerIdRef.current)
      timerIdRef.current = null
    }

    const rid = ++roundIdRef.current
    const g = gameRef.current
    g.phase = 'idle'
    g.points = []
    g.bet = 0
    g.autoCashAt = null

    setRoundPhase('bet')
    setBetTimer(BET_SECONDS)
    setCashedOut(false)
    setMult(1)
    setOverlayClass('')
    setStatusText('')
    setStatusClass('')
    re()

    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      drawGrid(ctx, canvas.width, canvas.height)
    }

    const t0 = Date.now()
    timerIdRef.current = setInterval(() => {
      if (!alive.current || roundIdRef.current !== rid) return
      const left = Math.max(0, BET_SECONDS - (Date.now() - t0) / 1000)
      setBetTimer(left)
      if (left <= 0) {
        clearInterval(timerIdRef.current)
        timerIdRef.current = null
        beginFlightRef.current()
      }
    }, 50)
  }, [drawGrid, re])

  useEffect(() => {
    startBetPhaseRef.current = startBetPhase
  }, [startBetPhase])

  const beginFlightRef = useRef(() => {})

  const beginFlight = useCallback(() => {
    if (!alive.current) return
    const lb = lockedBetRef.current
    lockedBetRef.current = null
    setLockedBet(null)

    const amount = lb?.amount ?? 0
    const autoAt = lb?.autoAt ?? null

    const crashAt = genCrashPoint()
    const g = gameRef.current
    g.phase = 'flying'
    g.crashAt = crashAt
    g.bet = amount
    g.autoCashAt = autoAt
    g.mult = 1
    g.startTime = performance.now()
    g.points = [{ t: 0, m: 1 }]
    g.userCashed = false
    g.cashOutIndex = -1
    g.cashOutMult = 1

    playCrashLaunch()

    setRoundPhase('flying')
    setCashedOut(false)
    setMult(1)
    setOverlayClass('')
    setStatusText('')
    setStatusClass('')
    re()

    g.raf = requestAnimationFrame(tick)
  }, [tick, re])

  useEffect(() => {
    beginFlightRef.current = beginFlight
  }, [beginFlight])

  useEffect(() => {
    alive.current = true
    const init = setTimeout(() => startBetPhaseRef.current(), 80)
    return () => {
      alive.current = false
      clearTimeout(init)
      clearAllTimers()
      const g = gameRef.current
      if (g.raf) cancelAnimationFrame(g.raf)
    }
  }, [clearAllTimers])

  const handleCashOut = useCallback(() => {
    performCashOut()
  }, [performCashOut])

  const handlePlaceBet = useCallback(() => {
    if (roundPhase !== 'bet' || lockedBetRef.current) return
    const amount = parseFloat(bet)
    if (!amount || amount <= 0 || amount > balance) return

    let autoAt = null
    const autoTrim = autoCashMult.trim()
    if (autoTrim !== '') {
      const ax = parseFloat(autoTrim.replace(',', '.'))
      if (!Number.isFinite(ax) || ax < 1.01 || ax > 100000) return
      autoAt = Math.round(ax * 100) / 100
    }

    addFunds(-amount)
    incrementTodayWager(amount)
    updateMissionProgress('crash', 'rounds', 1)
    updateMissionProgress('crash', 'wager', amount)
    addXP(Math.floor(amount * getXPMultiplier()))
    const entry = { amount, autoAt }
    lockedBetRef.current = entry
    setLockedBet(entry)
    playCrashBetLock()
    re()
  }, [
    roundPhase,
    bet,
    balance,
    addFunds,
    autoCashMult,
    re,
    incrementTodayWager,
    addXP,
    getXPMultiplier,
    updateMissionProgress,
  ])

  const handleCancelBet = useCallback(() => {
    if (roundPhase !== 'bet' || !lockedBetRef.current) return
    addFunds(lockedBetRef.current.amount)
    lockedBetRef.current = null
    setLockedBet(null)
    re()
  }, [roundPhase, addFunds, re])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const resize = () => {
      const rect = canvas.parentElement.getBoundingClientRect()
      canvas.width = rect.width
      canvas.height = rect.height
      const ctx = canvas.getContext('2d')
      const g = gameRef.current
      if (g.phase === 'flying') {
        drawScene(ctx, canvas.width, canvas.height, g.points, false, g.userCashed, g.cashOutIndex)
      } else if (g.phase === 'crashed') {
        drawScene(ctx, canvas.width, canvas.height, g.points, true, g.userCashed, g.cashOutIndex)
      } else {
        drawGrid(ctx, canvas.width, canvas.height)
      }
    }

    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [drawGrid, drawScene])

  useEffect(() => {
    return () => {
      const g = gameRef.current
      if (g.raf) cancelAnimationFrame(g.raf)
    }
  }, [])

  const betNum = parseFloat(bet) || 0
  const betting = roundPhase === 'bet'
  const flying = roundPhase === 'flying'
  const inPlay = flying && gameRef.current.bet > 0 && !cashedOut
  const autoTrim = autoCashMult.trim()
  const autoOk =
    autoTrim === '' ||
    (() => {
      const ax = parseFloat(autoTrim.replace(',', '.'))
      return Number.isFinite(ax) && ax >= 1.01 && ax <= 100000
    })()
  const canPlace = betting && !lockedBet && betNum > 0 && betNum <= balance && autoOk

  return (
    <div style={{ padding: '24px 0' }}>
      {hist.length > 0 && (
        <div className="cr-hist">
          {hist.map((h, i) => (
            <span
              key={i}
              className={`cr-hpip ${h.val < 2 ? 'low' : h.val < 5 ? 'mid' : 'high'}`}
            >
              {h.val.toFixed(2)}x
            </span>
          ))}
        </div>
      )}

      <div className="cr-game">
        <div className="cr-sidebar">
          <div>
            <div className="cr-label">Bet Amount</div>
            <div className="cr-bet-amt-row" style={{ marginTop: 6 }}>
              <div className="rl-field cr-bet-amt-field">
                <span className="cr-dollar" style={{ marginRight: 8 }}>
                  $
                </span>
                <input
                  className="rl-amt"
                  type="number"
                  placeholder="0.00"
                  value={bet}
                  onChange={(e) => setBet(e.target.value)}
                  disabled={!betting || lockedBet}
                />
              </div>
              {lockedBet ? (
                <button
                  type="button"
                  className="og-clear-bet-x"
                  onClick={handleCancelBet}
                  aria-label="Remove bet"
                >
                  &times;
                </button>
              ) : (parseFloat(String(bet).replace(/,/g, '')) || 0) > 0 ? (
                <button
                  type="button"
                  className="og-clear-bet-x"
                  onClick={() => setBet('')}
                  aria-label="Clear bet amount"
                >
                  &times;
                </button>
              ) : null}
            </div>
          </div>

          <div className="cr-qbs">
            {QUICK_BET_AMOUNTS.map((q) => (
              <button
                key={q}
                type="button"
                className="cr-qb"
                onClick={() =>
                  setBet(addToBetString(bet, q, Math.max(0, Math.floor(balance * 100) / 100)))
                }
                disabled={!betting || lockedBet}
              >
                +${q}
              </button>
            ))}
            <button
              type="button"
              className="cr-qb"
              onClick={() => setBet(String(Math.floor(balance * 100) / 100))}
              disabled={!betting || lockedBet}
            >
              MAX
            </button>
          </div>

          <div className="cr-auto">
            <div className="cr-label">Auto cash out (optional)</div>
            <div className="cr-auto-row">
              <div className="rl-field cr-auto-field">
                <input
                  className="rl-amt"
                  type="number"
                  min="1.01"
                  step="0.01"
                  placeholder="e.g. 2.00"
                  value={autoCashMult}
                  onChange={(e) => setAutoCashMult(e.target.value)}
                  disabled={!betting || lockedBet}
                />
              </div>
              <button
                type="button"
                className={`rl-play-cancel${autoCashMult.trim() ? ' show' : ''}`}
                disabled={!betting || lockedBet || !autoCashMult.trim()}
                onClick={() => setAutoCashMult('')}
                aria-label="Clear auto cash out"
              >
                &times;
              </button>
            </div>
          </div>

          <div className="cr-bal">
            <span>Balance</span>
            <span className="cr-bal-val">{fmt(balance)}</span>
          </div>

          {lockedBet && betting && (
            <div className="cr-locked">
              Locked: {fmt(lockedBet.amount)}
              {lockedBet.autoAt != null && (
                <span className="cr-locked-auto"> · Auto {lockedBet.autoAt.toFixed(2)}×</span>
              )}
            </div>
          )}

          {flying && inPlay ? (
            <button type="button" className="cr-start cashout" onClick={handleCashOut}>
              CASH OUT
            </button>
          ) : betting ? (
            <button
              type="button"
              className="cr-start"
              disabled={!canPlace}
              onClick={handlePlaceBet}
            >
              Place bet
            </button>
          ) : (
            <button type="button" className="cr-start" disabled>
              {flying ? 'IN FLIGHT…' : 'WAIT…'}
            </button>
          )}
        </div>

        <div className="cr-canvas-wrap">
          <canvas ref={canvasRef} className="cr-canvas" />
          {betting ? (
            <div className="cr-center-overlay">
              <div className="cr-center-timer-label">Next round in</div>
              <div className="cr-center-timer-value">{betTimer.toFixed(2)}s</div>
              <div className="cr-progress-track cr-progress-in-overlay">
                <div
                  className="cr-progress-fill"
                  style={{ width: `${(betTimer / BET_SECONDS) * 100}%` }}
                />
              </div>
            </div>
          ) : (
            <div className={`cr-mult-overlay ${overlayClass}`}>{mult.toFixed(2)}x</div>
          )}
          {statusText && (
            <div className={`cr-status ${statusClass}`}>{statusText}</div>
          )}
        </div>
      </div>
    </div>
  )
}
