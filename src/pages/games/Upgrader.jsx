import { useState, useRef, useEffect, useCallback } from 'react'
import { ArrowUp, RotateCw } from 'lucide-react'
import useStore from '../../store/useStore'
import { QUICK_BET_AMOUNTS, addToBetString } from '../../constants/quickBets'
import {
  playUpgraderWin,
  playUpgraderLose,
  playUpgraderSpin,
  playUpgraderSliderTick,
  playUpgraderFlip,
} from '../../utils/gameAudio'

const UP_CIRC = 2 * Math.PI * 82
const MAX_CHANCE = 0.8
const MIN_CHANCE = 0.01

const fmt = (v) => '$' + v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const clamp = (c) => Math.min(MAX_CHANCE, Math.max(MIN_CHANCE, c))

const PRESET_MULTS = [
  { label: '1.5X', mult: 1.5 },
  { label: '2X', mult: 2 },
  { label: '5X', mult: 5 },
  { label: '10X', mult: 10 },
]

const WHEEL_SIZE = 360

export default function Upgrader() {
  const balance = useStore((s) => s.balance)
  const addFunds = useStore((s) => s.addFunds)
  const incrementTodayWager = useStore((s) => s.incrementTodayWager)
  const addXP = useStore((s) => s.addXP)
  const getXPMultiplier = useStore((s) => s.getXPMultiplier)
  const updateMissionProgress = useStore((s) => s.updateMissionProgress)
  const applyWinBoosts = useStore((s) => s.applyWinBoosts)
  const applyLossBoosts = useStore((s) => s.applyLossBoosts)

  const [bet, setBet] = useState('1.00')
  const [mode, setMode] = useState('manual')
  const [instantUpgrader, setInstantUpgrader] = useState(false)
  const [chance, setChance] = useState(0.48)
  const [flip, setFlip] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState(null)
  const [showHandle, setShowHandle] = useState(true)
  const [dragging, setDragging] = useState(false)
  const [toast, setToast] = useState(null)
  const [lossCooldownUntil, setLossCooldownUntil] = useState(0)
  const [autoBetAmount, setAutoBetAmount] = useState('1.00')
  const [autoNumberOfBets, setAutoNumberOfBets] = useState('0')
  const [autoOnWinIncrease, setAutoOnWinIncrease] = useState('0')
  const [autoOnWinMode, setAutoOnWinMode] = useState('increase')
  const [autoOnLossIncrease, setAutoOnLossIncrease] = useState('0')
  const [autoOnLossMode, setAutoOnLossMode] = useState('increase')
  const [autoStopProfit, setAutoStopProfit] = useState('0')
  const [autoStopLoss, setAutoStopLoss] = useState('0')
  const [autoCurrentBet, setAutoCurrentBet] = useState('1.00')
  const [customMult, setCustomMult] = useState('2')
  const [customMultDraft, setCustomMultDraft] = useState('2')
  const [customMultEditing, setCustomMultEditing] = useState(false)
  const [autoRunning, setAutoRunning] = useState(false)
  const [instantHandleDismissed, setInstantHandleDismissed] = useState(false)

  const wheelRef = useRef(null)
  const rotorRef = useRef(null)
  const timers = useRef([])
  const lastSliderSoundAt = useRef(0)
  const autoRunningRef = useRef(false)
  const autoSessionNetRef = useRef(0)
  const autoBetsLeftRef = useRef(null)
  const autoCurrentBetRef = useRef('1.00')
  const doSpinRef = useRef(() => {})
  const instantManualLockUntilRef = useRef(0)

  const mult = +(0.96 / chance).toFixed(4)
  const betNum = parseFloat(mode === 'auto' ? autoCurrentBet : bet) || 0
  const winAmt = betNum * mult
  const lossCooldownActive = lossCooldownUntil > Date.now()

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    autoRunningRef.current = autoRunning
  }, [autoRunning])

  useEffect(() => {
    autoCurrentBetRef.current = autoCurrentBet
  }, [autoCurrentBet])

  useEffect(() => {
    const m = 0.96 / chance
    if (!Number.isFinite(m)) return
    const display = m.toFixed(2)
    setCustomMult(display)
    if (!customMultEditing) setCustomMultDraft(display)
  }, [chance, customMultEditing])

  useEffect(() => {
    if (!instantUpgrader) {
      setInstantHandleDismissed(false)
      setShowHandle(true)
      const rotor = rotorRef.current
      if (rotor) {
        rotor.style.transition = 'none'
        rotor.style.transform = 'rotate(0deg)'
      }
    }
  }, [instantUpgrader])

  useEffect(() => {
    if (mode === 'auto' && !autoRunning) {
      setAutoCurrentBet(autoBetAmount)
      autoCurrentBetRef.current = autoBetAmount
    }
  }, [mode, autoBetAmount, autoRunning])

  const onDragStart = useCallback(
    (e) => {
      if (spinning || (instantUpgrader && instantHandleDismissed)) return
      e.preventDefault()
      setDragging(true)
    },
    [spinning, instantUpgrader, instantHandleDismissed]
  )

  const resetInstantWheelAfterMultChange = useCallback(() => {
    if (!instantUpgrader) return
    setInstantHandleDismissed(false)
    setShowHandle(true)
    const rotor = rotorRef.current
    if (rotor) {
      rotor.style.transition = 'none'
      rotor.style.transform = 'rotate(0deg)'
    }
  }, [instantUpgrader])

  useEffect(() => {
    if (!dragging) return

    const onMove = (e) => {
      const el = wheelRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const px = e.touches ? e.touches[0].clientX : e.clientX
      const py = e.touches ? e.touches[0].clientY : e.clientY
      let a = Math.atan2(px - cx, -(py - cy))
      if (a < 0) a += 2 * Math.PI
      let c = a / (2 * Math.PI)
      if (flip) c = 1 - c
      const nextChance = clamp(c)
      setChance(nextChance)
      const now = Date.now()
      if (nextChance <= 0.8 && now - lastSliderSoundAt.current > 85) {
        playUpgraderSliderTick()
        lastSliderSoundAt.current = now
      }
    }

    const onUp = () => setDragging(false)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    window.addEventListener('touchmove', onMove, { passive: false })
    window.addEventListener('touchend', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onUp)
    }
  }, [dragging, flip])

  const doSpin = () => {
    const instantManualLocked =
      mode === 'manual' && instantUpgrader && Date.now() < instantManualLockUntilRef.current
    const effectiveBet = parseFloat(mode === 'auto' ? autoCurrentBetRef.current : bet) || 0
    const bal = useStore.getState().balance
    if (spinning || lossCooldownActive || instantManualLocked || effectiveBet <= 0 || effectiveBet > bal) return false

    const rotor = rotorRef.current
    if (rotor) {
      rotor.style.transition = 'none'
      rotor.style.transform = 'rotate(0deg)'
    }

    addFunds(-effectiveBet)
    incrementTodayWager(effectiveBet)
    updateMissionProgress('upgrader', 'rounds', 1)
    updateMissionProgress('upgrader', 'wager', effectiveBet)
    addXP(Math.floor(effectiveBet * getXPMultiplier()))
    setSpinning(true)
    setShowHandle(false)
    setResult(null)
    setToast(null)
    if (!instantUpgrader) playUpgraderSpin()

    const rollDeg = Math.random() * 360
    const winDeg = chance * 360
    const won = flip ? rollDeg >= 360 - winDeg : rollDeg < winDeg
    const spins = 4 + Math.floor(Math.random() * 4)
    const target = spins * 360 + ((360 - rollDeg) % 360)
    const capturedMult = mult
    const capturedBet = effectiveBet

    if (rotor) {
      if (instantUpgrader) {
        rotor.style.transition = 'none'
        rotor.style.transform = `rotate(${target}deg)`
      } else {
        rotor.style.transition = 'transform 3.2s cubic-bezier(0.18, 0.8, 0.22, 1)'
        rotor.style.transform = `rotate(${target}deg)`
      }
    }

    const resolveRound = () => {
      let w = 0
      let refund = 0
      if (won) {
        w = applyWinBoosts(+(capturedBet * capturedMult).toFixed(2), capturedBet)
        addFunds(w)
        updateMissionProgress('upgrader', 'wins', 1)
        setResult('win')
        playUpgraderWin()
        setToast({ id: Date.now() + Math.random(), type: 'win', text: `Won ${fmt(w)}!` })
      } else {
        refund = applyLossBoosts(capturedBet)
        if (refund > 0) addFunds(refund)
        setResult('lose')
        playUpgraderLose()
        setToast(null)
        setLossCooldownUntil(0)
      }

      const roundNet = won ? w - capturedBet : refund - capturedBet

      let shouldStopAuto = false
      if (mode === 'auto' && autoRunningRef.current) {
        autoSessionNetRef.current += roundNet
        const sp = parseFloat(autoStopProfit) || 0
        const sl = parseFloat(autoStopLoss) || 0
        if (sp > 0 && autoSessionNetRef.current >= sp) shouldStopAuto = true
        if (sl > 0 && autoSessionNetRef.current <= -sl) shouldStopAuto = true
        if (autoBetsLeftRef.current !== null) {
          autoBetsLeftRef.current -= 1
          if (autoBetsLeftRef.current <= 0) shouldStopAuto = true
        }
      }
      if (shouldStopAuto) {
        autoRunningRef.current = false
        setAutoRunning(false)
      }

      if (mode === 'auto') {
        const base = parseFloat(autoBetAmount) || 0
        const prev = capturedBet
        let next = base
        if (won) {
          next = autoOnWinMode === 'reset' ? base : prev * (1 + (parseFloat(autoOnWinIncrease) || 0) / 100)
        } else {
          next = autoOnLossMode === 'reset' ? base : prev * (1 + (parseFloat(autoOnLossIncrease) || 0) / 100)
        }
        next = Math.max(0.01, next)
        const ns = next.toFixed(2)
        autoCurrentBetRef.current = ns
        setAutoCurrentBet(ns)
      }

      const finalizeRound = () => {
        setSpinning(false)
        setResult(null)
        if (instantUpgrader) {
          setInstantHandleDismissed(true)
        } else {
          setShowHandle(true)
        }
        setToast(null)
        if (rotor && !instantUpgrader) {
          rotor.style.transition = 'none'
          rotor.style.transform = 'rotate(0deg)'
        }

        if (mode === 'auto' && autoRunningRef.current) {
          const tNext = setTimeout(() => {
            if (!autoRunningRef.current) return
            const eff = parseFloat(autoCurrentBetRef.current) || 0
            const bNow = useStore.getState().balance
            if (eff <= 0 || eff > bNow) {
              autoRunningRef.current = false
              setAutoRunning(false)
              return
            }
            doSpinRef.current()
          }, instantUpgrader ? 500 : 0)
          timers.current.push(tNext)
        }
      }

      if (mode === 'manual' && instantUpgrader) {
        instantManualLockUntilRef.current = Date.now() + 300
      }

      const resetDelay = instantUpgrader ? 0 : 500
      if (resetDelay === 0) {
        finalizeRound()
      } else {
        const t2 = setTimeout(finalizeRound, resetDelay)
        timers.current.push(t2)
      }
    }

    if (instantUpgrader) {
      resolveRound()
      return true
    }

    const t1 = setTimeout(resolveRound, 3250)
    timers.current.push(t1)
    return true
  }

  doSpinRef.current = doSpin

  const handleMainAction = () => {
    if (mode === 'auto') {
      if (autoRunning) {
        autoRunningRef.current = false
        setAutoRunning(false)
        return
      }
      const eff = parseFloat(autoBetAmount) || 0
      const balNow = useStore.getState().balance
      if (spinning || lossCooldownActive || eff <= 0 || eff > balNow) return
      autoSessionNetRef.current = 0
      const nb = parseInt(String(autoNumberOfBets).trim(), 10)
      autoBetsLeftRef.current = Number.isFinite(nb) && nb > 0 ? nb : null
      autoCurrentBetRef.current = autoBetAmount
      setAutoCurrentBet(autoBetAmount)
      autoRunningRef.current = true
      setAutoRunning(true)
      if (!doSpin()) {
        autoRunningRef.current = false
        setAutoRunning(false)
      }
      return
    }
    doSpin()
  }

  const ang = flip ? (1 - chance) * 2 * Math.PI : chance * 2 * Math.PI
  const wheelScale = WHEEL_SIZE / 200
  const ringRadius = 82 * wheelScale
  const wheelCenter = WHEEL_SIZE / 2
  const hx = wheelCenter + ringRadius * Math.sin(ang)
  const hy = wheelCenter - ringRadius * Math.cos(ang)

  const winLen = chance * UP_CIRC
  const loseLen = (1 - chance) * UP_CIRC

  const winDA = `${winLen} ${UP_CIRC}`
  const winDO = flip ? -loseLen : 0
  const loseDA = `${loseLen} ${UP_CIRC}`
  const loseDO = flip ? 0 : -winLen

  const isPresetBtn = (m) => m && Math.abs(chance - clamp(0.96 / m)) < 0.004

  const updateChanceFromCustomInput = (raw) => {
    const v = parseFloat(String(raw).replace(',', '.'))
    if (!Number.isFinite(v) || v <= 0) return
    const needed = 0.96 / v
    if (needed >= MIN_CHANCE && needed <= MAX_CHANCE) {
      resetInstantWheelAfterMultChange()
      setChance(needed)
    }
  }

  const onCustomMultChange = (raw) => {
    setCustomMultDraft(raw)
    updateChanceFromCustomInput(raw)
  }

  const commitCustomMultiplier = () => {
    setCustomMultEditing(false)
    const v = parseFloat(String(customMultDraft).replace(',', '.'))
    if (!Number.isFinite(v) || v <= 0) {
      setCustomMultDraft(customMult)
      return
    }
    const needed = 0.96 / v
    if (needed >= MIN_CHANCE && needed <= MAX_CHANCE) {
      const normalized = (0.96 / clamp(needed)).toFixed(2)
      setCustomMult(normalized)
      setCustomMultDraft(normalized)
      resetInstantWheelAfterMultChange()
      setChance(clamp(needed))
      return
    }
    setCustomMultDraft(customMult)
  }

  const mainButtonDisabled =
    mode === 'auto'
      ? autoRunning
        ? false
        : spinning ||
          lossCooldownActive ||
          (parseFloat(autoBetAmount) || 0) <= 0 ||
          (parseFloat(autoBetAmount) || 0) > balance
      : spinning ||
        lossCooldownActive ||
        (parseFloat(bet) || 0) <= 0 ||
        (parseFloat(bet) || 0) > balance

  const mainButtonLabel =
    mode === 'auto'
      ? autoRunning
        ? 'STOP'
        : spinning
          ? 'SPINNING...'
          : lossCooldownActive
            ? 'WAIT...'
            : 'Apply auto'
      : spinning
        ? 'SPINNING...'
        : lossCooldownActive
          ? 'WAIT...'
          : 'UPGRADE'

  return (
    <div style={{ padding: '24px 0' }}>
      <div className="up-layout">
        <div className="up-panel">
          <div className="up-mode-row">
            <button
              className={`up-mode-btn${mode === 'manual' ? ' on' : ''}`}
              onClick={() => {
                setMode('manual')
                if (autoRunning) {
                  autoRunningRef.current = false
                  setAutoRunning(false)
                }
              }}
              disabled={spinning || lossCooldownActive}
            >
              Manual
            </button>
            <button
              className={`up-mode-btn${mode === 'auto' ? ' on' : ''}`}
              onClick={() => setMode('auto')}
              disabled={spinning || lossCooldownActive}
            >
              Auto
            </button>
          </div>

          <div className="up-panel-title up-bet-title">Bet Amount</div>
          {mode === 'manual' && (
            <>
              <div className="up-amt-row">
                <div className="up-amt-wrap">
                  <span className="up-dollar">$</span>
                  <input
                    className="up-amt"
                    type="number"
                    value={bet}
                    onChange={(e) => setBet(e.target.value)}
                    min="0"
                    step="0.01"
                    disabled={spinning || lossCooldownActive}
                  />
                </div>
                {(parseFloat(String(bet).replace(/,/g, '')) || 0) > 0 && (
                  <button
                    type="button"
                    className="og-clear-bet-x"
                    onClick={() => setBet('0.00')}
                    disabled={spinning || lossCooldownActive}
                    aria-label="Clear bet"
                  >
                    &times;
                  </button>
                )}
              </div>
              <div className="up-qbs">
                {QUICK_BET_AMOUNTS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className="up-qb"
                    onClick={() =>
                      setBet(addToBetString(bet, v, Math.max(0, Math.floor(balance * 100) / 100)))
                    }
                    disabled={spinning || lossCooldownActive}
                  >
                    +${v}
                  </button>
                ))}
                <button
                  type="button"
                  className="up-qb"
                  onClick={() => setBet(Math.max(0, Math.floor(balance * 100) / 100).toFixed(2))}
                  disabled={spinning || lossCooldownActive}
                >
                  MAX
                </button>
              </div>
            </>
          )}

          {mode === 'auto' && (
            <div className="up-auto-grid">
              <label className="up-auto-field">
                <span>Bet amount</span>
                <div className="up-auto-bet-row">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="up-no-spin"
                    value={autoBetAmount}
                    onChange={(e) => setAutoBetAmount(e.target.value)}
                    disabled={autoRunning || spinning || lossCooldownActive}
                  />
                  {(parseFloat(String(autoBetAmount).replace(/,/g, '')) || 0) > 0 && (
                    <button
                      type="button"
                      className="og-clear-bet-x og-clear-bet-x--h44"
                      onClick={() => setAutoBetAmount('0')}
                      disabled={autoRunning || spinning || lossCooldownActive}
                      aria-label="Clear bet amount"
                    >
                      &times;
                    </button>
                  )}
                </div>
              </label>
              <label className="up-auto-field">
                <span>Number of bets (0 = infinite)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="up-no-spin"
                  value={autoNumberOfBets}
                  onChange={(e) => setAutoNumberOfBets(e.target.value)}
                  disabled={autoRunning || spinning || lossCooldownActive}
                />
              </label>
              <div className="up-auto-field">
                <span>On win conditions</span>
                <div className="up-auto-row">
                  <span className="up-auto-prefix">Increase by</span>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    className="up-no-spin"
                    value={autoOnWinIncrease}
                    onChange={(e) => setAutoOnWinIncrease(e.target.value)}
                    disabled={autoOnWinMode === 'reset' || autoRunning}
                  />
                  <span className="up-auto-suffix">%</span>
                  <button
                    type="button"
                    className={`up-auto-chip${autoOnWinMode === 'increase' ? ' on' : ''}`}
                    onClick={() => setAutoOnWinMode('increase')}
                    disabled={autoRunning || spinning || lossCooldownActive}
                  >
                    Increase
                  </button>
                  <button
                    type="button"
                    className={`up-auto-chip${autoOnWinMode === 'reset' ? ' on' : ''}`}
                    onClick={() => setAutoOnWinMode('reset')}
                    disabled={autoRunning || spinning || lossCooldownActive}
                  >
                    Reset
                  </button>
                </div>
              </div>
              <div className="up-auto-field">
                <span>On loss conditions</span>
                <div className="up-auto-row">
                  <span className="up-auto-prefix">Increase by</span>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    className="up-no-spin"
                    value={autoOnLossIncrease}
                    onChange={(e) => setAutoOnLossIncrease(e.target.value)}
                    disabled={autoOnLossMode === 'reset' || autoRunning}
                  />
                  <span className="up-auto-suffix">%</span>
                  <button
                    type="button"
                    className={`up-auto-chip${autoOnLossMode === 'increase' ? ' on' : ''}`}
                    onClick={() => setAutoOnLossMode('increase')}
                    disabled={autoRunning || spinning || lossCooldownActive}
                  >
                    Increase
                  </button>
                  <button
                    type="button"
                    className={`up-auto-chip${autoOnLossMode === 'reset' ? ' on' : ''}`}
                    onClick={() => setAutoOnLossMode('reset')}
                    disabled={autoRunning || spinning || lossCooldownActive}
                  >
                    Reset
                  </button>
                </div>
              </div>
              <label className="up-auto-field">
                <span>Stop on profit</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="up-no-spin"
                  value={autoStopProfit}
                  onChange={(e) => setAutoStopProfit(e.target.value)}
                  disabled={autoRunning || spinning || lossCooldownActive}
                />
              </label>
              <label className="up-auto-field">
                <span>Stop on loss</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="up-no-spin"
                  value={autoStopLoss}
                  onChange={(e) => setAutoStopLoss(e.target.value)}
                  disabled={autoRunning || spinning || lossCooldownActive}
                />
              </label>
            </div>
          )}

          <div className="up-panel-divider" />
          <label className="up-instant-row">
            <input
              type="checkbox"
              checked={instantUpgrader}
              onChange={(e) => setInstantUpgrader(e.target.checked)}
              disabled={autoRunning || spinning || lossCooldownActive}
            />
            <span>Instant upgrader</span>
          </label>
        </div>

        <div className="up-wheel-area">
          <div
            ref={wheelRef}
            className={`up-wheel-wrap${result === 'win' ? ' result-win' : ''}${result === 'lose' ? ' result-lose' : ''}`}
          >
            <button
              className={`up-go up-flip-icon${flip ? ' on' : ''}`}
              onClick={() => {
                if (spinning || lossCooldownActive) return
                playUpgraderFlip()
                setFlip((f) => !f)
              }}
              disabled={autoRunning || spinning || lossCooldownActive}
              aria-label={flip ? 'Flip side active' : 'Flip side'}
              title={flip ? 'Flip side active' : 'Flip side'}
            >
              <RotateCw size={16} />
            </button>
            <div className="up-arrow-pointer" />
            <div className="up-wheel-rotor" ref={rotorRef}>
              <svg className="up-wheel-svg" viewBox="0 0 200 200">
                <circle className="up-ring-bg" cx="100" cy="100" r="82" />
                <circle
                  className="up-ring-lose"
                  cx="100"
                  cy="100"
                  r="82"
                  strokeDasharray={loseDA}
                  strokeDashoffset={loseDO}
                />
                <circle
                  className="up-ring-win"
                  cx="100"
                  cy="100"
                  r="82"
                  strokeDasharray={winDA}
                  strokeDashoffset={winDO}
                />
              </svg>
            </div>
            <div className="up-center-info">
              <div className="up-pct">{(chance * 100).toFixed(1)}%</div>
              <div className="up-pct-label">WIN CHANCE</div>
            </div>
            {showHandle && !(instantUpgrader && instantHandleDismissed) && (
              <div
                className={`up-drag-handle${dragging ? ' dragging' : ''}`}
                style={{ left: hx, top: hy }}
                onMouseDown={onDragStart}
                onTouchStart={onDragStart}
              />
            )}
          </div>
        </div>

        <div className="up-panel">
          <div className="up-panel-title">Potential Win</div>
          <div className="up-win-display">
            <div className="up-arrow-icon">
              <ArrowUp size={24} />
            </div>
            <div className="up-win-amount">{fmt(isNaN(winAmt) ? 0 : winAmt)}</div>
            <div className="up-win-mult">{mult.toFixed(2)}x</div>
            <div className="up-win-label">multiplier</div>
          </div>
        </div>
      </div>

      <div className="up-bottom">
        <div className="up-mults">
          <label className="up-custom-mult">
            <span className="up-custom-mult-label">×</span>
            <input
              className="up-custom-mult-input up-no-spin"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={customMultDraft}
              onChange={(e) => onCustomMultChange(e.target.value)}
              onFocus={() => setCustomMultEditing(true)}
              onBlur={commitCustomMultiplier}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitCustomMultiplier()
                  e.currentTarget.blur()
                }
              }}
              disabled={spinning || lossCooldownActive}
              aria-label="Multiplier"
            />
          </label>
          {PRESET_MULTS.map((p) => (
            <button
              key={p.label}
              type="button"
              className={`up-mult-btn${isPresetBtn(p.mult) ? ' active' : ''}`}
              onClick={() => {
                resetInstantWheelAfterMultChange()
                setChance(clamp(0.96 / p.mult))
              }}
              disabled={spinning || lossCooldownActive}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`up-go${mode === 'auto' && autoRunning ? ' up-stop' : ''}`}
          onClick={handleMainAction}
          disabled={mainButtonDisabled}
        >
          {mainButtonLabel}
        </button>
      </div>

      {toast?.type === 'win' && (
        <div
          key={toast.id}
          className="up-result-toast win show"
        >
          {toast.text}
        </div>
      )}
    </div>
  )
}
