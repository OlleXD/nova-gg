import { useState, useCallback, useRef, useEffect } from 'react'
import { Gem, Bomb } from 'lucide-react'
import useStore from '../../store/useStore'
import { QUICK_BET_AMOUNTS, addToBetString } from '../../constants/quickBets'
import {
  playMinesStart,
  playMinesGem,
  playMinesBombHit,
  playMinesCashOut,
  playMinesWinClear,
} from '../../utils/gameAudio'

const fmt = v => '$' + v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const GRID_SIZES = [3, 5, 7]
const MINE_PRESETS = [1, 3, 5, 10, 15]

function calcMultiplier(total, mines, revealed) {
  if (revealed === 0) return 1
  let prob = 1
  const safe = total - mines
  for (let i = 0; i < revealed; i++) {
    prob *= (safe - i) / (total - i)
  }
  return 0.96 / prob
}

function calcNextMultiplier(total, mines, revealed) {
  const safe = total - mines
  if (revealed >= safe) return null
  let prob = 1
  for (let i = 0; i <= revealed; i++) {
    prob *= (safe - i) / (total - i)
  }
  return 0.96 / prob
}

export default function Mines() {
  const balance = useStore(s => s.balance)
  const addFunds = useStore(s => s.addFunds)
  const incrementTodayWager = useStore(s => s.incrementTodayWager)
  const addXP = useStore(s => s.addXP)
  const getXPMultiplier = useStore(s => s.getXPMultiplier)
  const updateMissionProgress = useStore(s => s.updateMissionProgress)
  const applyWinBoosts = useStore(s => s.applyWinBoosts)
  const applyLossBoosts = useStore(s => s.applyLossBoosts)

  const [bet, setBet] = useState('10.00')
  const [gridSize, setGridSize] = useState(5)
  const [mineCount, setMineCount] = useState(3)
  const [playing, setPlaying] = useState(false)
  const [board, setBoard] = useState([])
  const [revealed, setRevealed] = useState([])
  const [minePositions, setMinePositions] = useState(new Set())
  const [gameOver, setGameOver] = useState(false)
  const [won, setWon] = useState(false)
  const [revealedCount, setRevealedCount] = useState(0)
  const [statusText, setStatusText] = useState('')
  const betRef = useRef(0)

  const totalTiles = gridSize * gridSize
  const safeTiles = totalTiles - mineCount
  const currentMult = calcMultiplier(totalTiles, mineCount, revealedCount)
  const nextMult = calcNextMultiplier(totalTiles, mineCount, revealedCount)

  const clampMines = useCallback((gs) => {
    const max = gs * gs - 1
    if (mineCount > max) setMineCount(Math.min(3, max))
  }, [mineCount])

  useEffect(() => { clampMines(gridSize) }, [gridSize, clampMines])

  /** After a round, changing grid size must hide tiles and show the new layout (not the old reveal state). */
  useEffect(() => {
    if (playing) return
    const t = gridSize * gridSize
    setBoard(Array(t).fill(null))
    setRevealed(Array(t).fill(false))
    setMinePositions(new Set())
    setGameOver(false)
    setWon(false)
    setRevealedCount(0)
    setStatusText('')
  }, [gridSize])

  const startGame = () => {
    const b = parseFloat(bet)
    if (!b || b <= 0 || b > balance) return
    betRef.current = b
    addFunds(-b)
    incrementTodayWager(b)
    updateMissionProgress('mines', 'rounds', 1)
    updateMissionProgress('mines', 'wager', b)
    addXP(Math.floor(b * getXPMultiplier()))

    const positions = new Set()
    while (positions.size < mineCount) {
      positions.add(Math.floor(Math.random() * totalTiles))
    }

    setMinePositions(positions)
    setBoard(Array(totalTiles).fill(null))
    setRevealed(Array(totalTiles).fill(false))
    setRevealedCount(0)
    setGameOver(false)
    setWon(false)
    setPlaying(true)
    setStatusText('')
    playMinesStart()
  }

  const revealAllMines = (newRevealed) => {
    const full = [...newRevealed]
    minePositions.forEach(i => { full[i] = true })
    setRevealed(full)
  }

  const clickTile = (idx) => {
    if (!playing || gameOver || revealed[idx]) return

    const newRevealed = [...revealed]
    newRevealed[idx] = true
    setRevealed(newRevealed)

    if (minePositions.has(idx)) {
      const refund = applyLossBoosts(betRef.current)
      if (refund > 0) addFunds(refund)
      setGameOver(true)
      setWon(false)
      setPlaying(false)
      setStatusText(refund > 0 ? `Boom! Lost ${fmt(betRef.current)} · Shield refund ${fmt(refund)}` : `Boom! You lost ${fmt(betRef.current)}`)
      playMinesBombHit()
      revealAllMines(newRevealed)
      return
    }

    const newCount = revealedCount + 1
    setRevealedCount(newCount)

    if (newCount >= safeTiles) {
      const mult = calcMultiplier(totalTiles, mineCount, newCount)
      const winnings = applyWinBoosts(betRef.current * mult, betRef.current)
      addFunds(winnings)
      setGameOver(true)
      setWon(true)
      setPlaying(false)
      setStatusText(`All clear! Won ${fmt(winnings)}`)
      playMinesWinClear()
      updateMissionProgress('mines', 'wins', 1)
    } else {
      playMinesGem()
    }
  }

  const cashOut = () => {
    if (!playing || gameOver || revealedCount === 0) return
    const winnings = applyWinBoosts(betRef.current * currentMult, betRef.current)
    addFunds(winnings)
    setGameOver(true)
    setWon(true)
    setPlaying(false)
    setStatusText(`Cashed out ${fmt(winnings)}`)
    playMinesCashOut()
    revealAllMines(revealed)
    updateMissionProgress('mines', 'wins', 1)
  }

  const maxMines = totalTiles - 1
  const mineOptions = MINE_PRESETS.filter(m => m <= maxMines)

  return (
    <div className="mn-page">
      <div className="mn-game">
        {/* Left Panel */}
        <div className="mn-panel mn-panel--bet">
          <div className="mn-label">Bet Amount</div>
          <div className="mn-amt-row">
            <div className="mn-amt-wrap">
              <span className="mn-dollar">$</span>
              <input
                className="mn-amt"
                type="number"
                min="0.01"
                step="0.01"
                value={bet}
                onChange={e => setBet(e.target.value)}
                disabled={playing}
              />
            </div>
            {!playing && (parseFloat(String(bet).replace(/,/g, '')) || 0) > 0 && (
              <button
                type="button"
                className="og-clear-bet-x og-clear-bet-x--h56"
                onClick={() => setBet('0.00')}
                aria-label="Clear bet"
              >
                &times;
              </button>
            )}
          </div>
          <div className="mn-qbs">
            {QUICK_BET_AMOUNTS.map(q => (
              <button
                key={q}
                type="button"
                className="mn-qb"
                onClick={() => !playing && setBet(addToBetString(bet, q, Math.max(0, Math.round(balance * 100) / 100)))}
                disabled={playing}
              >
                +${q}
              </button>
            ))}
            <button
              type="button"
              className="mn-qb"
              onClick={() => !playing && setBet(Math.max(0, Math.floor(balance * 100) / 100).toFixed(2))}
              disabled={playing}
            >
              MAX
            </button>
          </div>

          <div className="mn-label">Mines</div>
          <div className="mn-mine-sel">
            {mineOptions.map(m => (
              <button
                key={m}
                className={`mn-mine-btn${mineCount === m ? ' active' : ''}`}
                onClick={() => !playing && setMineCount(m)}
                disabled={playing}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="mn-label">Grid Size</div>
          <div className="mn-grid-sel">
            {GRID_SIZES.map(g => (
              <button
                key={g}
                className={`mn-grid-btn${gridSize === g ? ' active' : ''}`}
                onClick={() => !playing && setGridSize(g)}
                disabled={playing}
              >
                {g}×{g}
              </button>
            ))}
          </div>

          <div className="mn-bal">
            <span>Balance</span>
            <span className="mn-bal-val">{fmt(balance)}</span>
          </div>

          <button
            className="mn-start-btn"
            onClick={startGame}
            disabled={playing || !parseFloat(bet) || parseFloat(bet) > balance}
          >
            Start Game
          </button>
        </div>

        {/* Center Board */}
        <div className="mn-board-wrap">
          <div className={`mn-board g${gridSize}`}>
            {(playing || gameOver ? board : Array(totalTiles).fill(null)).map((_, idx) => {
              const isRevealed = revealed[idx]
              const isMine = minePositions.has(idx)
              const isGem = isRevealed && !isMine
              const isMineTile = isRevealed && isMine
              const disabled = !playing || gameOver

              let cls = 'mn-tile'
              if (isRevealed) cls += ' revealed'
              if (isGem) cls += ' gem'
              if (isMineTile) cls += ' mine'
              if (disabled && !isRevealed) cls += ' disabled'

              return (
                <button key={idx} className={cls} onClick={() => clickTile(idx)}>
                  {isGem && <Gem size={40} />}
                  {isMineTile && <Bomb size={40} />}
                </button>
              )
            })}
          </div>
        </div>

        {/* Right Info */}
        <div className="mn-panel mn-info mn-panel--stat">
          <div className="mn-stat-top">
            <div className="mn-label mn-label--center">Current Multiplier</div>
            <div className="mn-info-mult">
              {playing && revealedCount > 0 ? `${currentMult.toFixed(2)}×` : '—'}
            </div>

            <div className="mn-label mn-label--center">Next Tile</div>
            <div className="mn-info-next">
              {playing && nextMult ? `${nextMult.toFixed(2)}×` : '—'}
            </div>
          </div>

          <div className="mn-stat-bottom">
            <button
              type="button"
              className="mn-cashout"
              onClick={cashOut}
              disabled={!playing || gameOver || revealedCount === 0}
            >
              Cash Out {playing && revealedCount > 0 ? fmt(betRef.current * currentMult) : ''}
            </button>

            <div className={`mn-info-status${won ? ' win' : gameOver ? ' lose' : ''}`}>
              {statusText}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
