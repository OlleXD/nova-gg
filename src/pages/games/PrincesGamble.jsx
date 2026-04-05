import { useState, useCallback, useMemo } from 'react'
import { Crown, Heart, DoorOpen, Sparkles, Skull, Coins, ArrowRight, RotateCcw } from 'lucide-react'
import useStore from '../../store/useStore'
import {
  playPrinceDoorOpen,
  playPrinceGoodDoor,
  playPrinceBadDoor,
  playPrinceCashOut,
  playPrinceGameOver,
  playPrinceNextRoom,
} from '../../utils/gameAudio'

const OUTCOMES = {
  GOOD: 'good',
  NEUTRAL: 'neutral', 
  BAD: 'bad'
}

const OUTCOME_CONFIG = {
  [OUTCOMES.GOOD]: { multiplier: 0.6, icon: Sparkles, label: 'Treasure!', color: '#4ade80' },
  [OUTCOMES.NEUTRAL]: { multiplier: 0.2, icon: Coins, label: 'Gold coins', color: '#fbbf24' },
  [OUTCOMES.BAD]: { multiplier: 0, icon: Skull, label: 'Trap!', color: '#f87171', damage: 1 }
}

export default function PrincesGamble() {
  const player = useStore((s) => s.player)
  const cashOutStore = useStore((s) => s.cashOut)
  const addFunds = useStore((s) => s.addFunds)
  const addToast = useStore((s) => s.addToast)
  const addXP = useStore((s) => s.addXP)
  const isLoggedIn = useStore((s) => s.isLoggedIn)

  const [bet, setBet] = useState(10)
  const [gameState, setGameState] = useState('idle') // idle, playing, ended
  const [lives, setLives] = useState(3)
  const [multiplier, setMultiplier] = useState(1.0)
  const [room, setRoom] = useState(1)
  const [doors, setDoors] = useState([null, null, null])
  const [selectedDoor, setSelectedDoor] = useState(null)
  const [revealedOutcome, setRevealedOutcome] = useState(null)
  const [history, setHistory] = useState([])
  const [isBossRoom, setIsBossRoom] = useState(false)
  const [waitingForNext, setWaitingForNext] = useState(false)

  const generateDoors = useCallback(() => {
    const outcomes = [OUTCOMES.GOOD, OUTCOMES.NEUTRAL, OUTCOMES.BAD]
    // Shuffle array
    const shuffled = [...outcomes].sort(() => Math.random() - 0.5)
    return shuffled
  }, [])

  const startGame = () => {
    if (!isLoggedIn) {
      addToast('Please log in to play', 'error')
      return
    }
    if (bet > player.balance) {
      addToast('Insufficient balance', 'error')
      return
    }
    if (bet < 1) {
      addToast('Minimum bet is $1', 'error')
      return
    }

    // Generate doors first
    const initialDoors = generateDoors()
    
    cashOutStore(bet)
    setGameState('playing')
    setLives(3)
    setMultiplier(1.0)
    setRoom(1)
    setDoors(initialDoors)
    setSelectedDoor(null)
    setRevealedOutcome(null)
    setHistory([])
    setIsBossRoom(false)
  }

  const resetGame = () => {
    setGameState('idle')
    setLives(3)
    setMultiplier(1.0)
    setRoom(1)
    setDoors([null, null, null])
    setSelectedDoor(null)
    setRevealedOutcome(null)
    setHistory([])
    setIsBossRoom(false)
  }

  const selectDoor = (index) => {
    if (gameState !== 'playing' || selectedDoor !== null || waitingForNext) return

    playPrinceDoorOpen()
    setSelectedDoor(index)
    const outcome = doors[index]
    setRevealedOutcome(outcome)
    setWaitingForNext(true)

    const config = OUTCOME_CONFIG[outcome]

    // Apply outcome immediately
    if (outcome === OUTCOMES.BAD) {
      const newLives = lives - 1
      setLives(newLives)

      if (newLives <= 0) {
        setTimeout(() => {
          playPrinceGameOver()
          setGameState('ended')
          addToast('Game Over! You ran out of lives.', 'error')
          addXP(Math.floor(bet * 0.1))
        }, 1000)
      } else {
        playPrinceBadDoor()
      }
    } else if (outcome === OUTCOMES.GOOD) {
      playPrinceGoodDoor()
      const newMultiplier = multiplier + config.multiplier
      setMultiplier(newMultiplier)
    } else {
      // Neutral - small coin sound
      playPrinceGoodDoor()
      const newMultiplier = multiplier + config.multiplier
      setMultiplier(newMultiplier)
    }
  }

  const nextRoom = () => {
    if (!waitingForNext || gameState !== 'playing') return
    
    playPrinceNextRoom()
    const nextRoomNum = room + 1
    setRoom(nextRoomNum)
    setIsBossRoom(nextRoomNum % 5 === 0)
    setDoors(generateDoors())
    setSelectedDoor(null)
    setRevealedOutcome(null)
    setWaitingForNext(false)
    setHistory((prev) => [...prev, { room, outcome: revealedOutcome, multiplier: multiplier.toFixed(2) }])
  }

  const cashOut = () => {
    if (gameState !== 'playing') return

    playPrinceCashOut()
    const winnings = Math.floor(bet * multiplier)
    const profit = winnings - bet

    addFunds(winnings)
    addXP(Math.floor(bet * multiplier * 0.5))

    setGameState('ended')
    addToast(`Cashed out! Won $${winnings.toLocaleString()} (${multiplier.toFixed(2)}x)`, 'success')
  }

  const potentialWinnings = useMemo(() => Math.floor(bet * multiplier), [bet, multiplier])

  const getDoorContent = (index) => {
    // If no door selected yet, show closed doors
    if (selectedDoor === null) {
      return (
        <>
          <DoorOpen size={48} strokeWidth={1.5} />
          <span className="pg-door-number">{index + 1}</span>
        </>
      )
    }

    // After selection, reveal what was behind THIS door
    const doorOutcome = doors[index]
    const config = OUTCOME_CONFIG[doorOutcome]
    const Icon = config.icon
    
    return (
      <>
        <Icon size={48} strokeWidth={1.5} style={{ color: config.color }} />
        <span className="pg-door-label" style={{ color: config.color }}>
          {config.label}
        </span>
      </>
    )
  }

  return (
    <div className="pg-page">
      <div className="pg-container">
        {/* Header */}
        <div className="pg-header">
          <div className="pg-title-wrap">
            <Crown size={28} className="pg-crown" />
            <h1 className="pg-title">Prince&apos;s Gamble</h1>
          </div>
          <p className="pg-subtitle">Rescue the princess! Choose wisely, survive the castle.</p>
        </div>

        {/* Stats Bar */}
        <div className="pg-stats-bar">
          <div className="pg-stat">
            <span className="pg-stat-label">Room</span>
            <span className="pg-stat-value">{room}</span>
            {isBossRoom && <span className="pg-boss-badge">BOSS</span>}
          </div>
          <div className="pg-stat">
            <span className="pg-stat-label">Lives</span>
            <div className="pg-lives">
              {[...Array(3)].map((_, i) => (
                <Heart
                  key={i}
                  size={20}
                  className={`pg-life ${i < lives ? 'pg-life--active' : 'pg-life--lost'}`}
                  fill={i < lives ? '#f87171' : 'transparent'}
                />
              ))}
            </div>
          </div>
          <div className="pg-stat">
            <span className="pg-stat-label">Multiplier</span>
            <span className="pg-stat-value pg-stat-value--multiplier">{multiplier.toFixed(2)}x</span>
          </div>
          <div className="pg-stat">
            <span className="pg-stat-label">Potential</span>
            <span className="pg-stat-value pg-stat-value--winnings">${potentialWinnings.toLocaleString()}</span>
          </div>
        </div>

        {/* Game Area */}
        <div className="pg-game-area">
          {gameState === 'idle' ? (
            <div className="pg-start-screen">
              <div className="pg-start-card">
                <div className="pg-prince-art">
                  <div className="pg-prince-circle">
                    <svg viewBox="0 0 120 120" className="pg-prince-svg">
                      {/* Castle background */}
                      <rect x="10" y="60" width="100" height="50" fill="#2d3748" rx="4" />
                      <rect x="20" y="40" width="20" height="30" fill="#4a5568" rx="2" />
                      <rect x="50" y="30" width="25" height="40" fill="#4a5568" rx="2" />
                      <rect x="80" y="45" width="20" height="25" fill="#4a5568" rx="2" />
                      <polygon points="30,40 25,25 35,25" fill="#718096" />
                      <polygon points="62,30 57,15 67,15" fill="#718096" />
                      <polygon points="90,45 85,30 95,30" fill="#718096" />
                      {/* Prince figure */}
                      <circle cx="60" cy="55" r="12" fill="#fbbf24" />
                      <rect x="52" y="65" width="16" height="25" fill="#3b82f6" rx="3" />
                      <rect x="48" y="70" width="8" height="20" fill="#3b82f6" rx="2" />
                      <rect x="64" y="70" width="8" height="20" fill="#3b82f6" rx="2" />
                      {/* Crown */}
                      <polygon points="60,38 52,48 56,46 60,48 64,46 68,48" fill="#fbbf24" stroke="#d97706" strokeWidth="1" />
                      {/* Sword */}
                      <rect x="72" y="60" width="3" height="25" fill="#9ca3af" rx="1" />
                      <polygon points="73.5,55 70,60 77,60" fill="#e5e7eb" />
                    </svg>
                  </div>
                </div>
                <h2 className="pg-start-title">Enter the Castle</h2>
                <p className="pg-start-text">
                  Choose doors to advance through the castle. Find treasure to increase your multiplier.
                  Avoid traps - 3 strikes and you lose everything!
                </p>
                <div className="pg-rules">
                  <div className="pg-rule">
                    <Sparkles size={16} className="pg-rule-icon pg-rule-icon--good" />
                    <span>Good Door: +0.6x multiplier</span>
                  </div>
                  <div className="pg-rule">
                    <Coins size={16} className="pg-rule-icon pg-rule-icon--neutral" />
                    <span>Neutral Door: +0.2x multiplier</span>
                  </div>
                  <div className="pg-rule">
                    <Skull size={16} className="pg-rule-icon pg-rule-icon--bad" />
                    <span>Bad Door: -1 life</span>
                  </div>
                </div>
                <div className="pg-bet-controls">
                  <label className="pg-bet-label">Bet Amount</label>
                  <div className="pg-bet-input-wrap">
                    <span className="pg-bet-currency">$</span>
                    <input
                      type="number"
                      className="pg-bet-input"
                      value={bet}
                      onChange={(e) => setBet(Math.max(1, parseInt(e.target.value) || 0))}
                      min="1"
                      step="1"
                    />
                  </div>
                  <div className="pg-bet-presets">
                    {[1, 5, 10, 25, 50, 100].map((amount) => (
                      <button
                        key={amount}
                        className="pg-bet-preset"
                        onClick={() => setBet(amount)}
                        type="button"
                      >
                        ${amount}
                      </button>
                    ))}
                  </div>
                </div>
                <button className="pg-start-btn" onClick={startGame} type="button">
                  Start Adventure
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Doors */}
              <div className="pg-doors-container">
                <h3 className="pg-room-title">
                  {isBossRoom ? 'BOSS ROOM' : `Room ${room}`}
                </h3>
                <p className="pg-room-subtitle">
                  {selectedDoor === null 
                    ? 'Choose a door to continue...' 
                    : waitingForNext && lives > 0
                      ? 'You revealed the doors! Continue or Cash Out?' 
                      : 'Door revealed!'}
                </p>

                <div className="pg-doors">
                  {doors.map((outcome, index) => (
                    <button
                      key={index}
                      className={`pg-door ${
                        selectedDoor === index ? 'pg-door--selected' : ''
                      } ${selectedDoor !== null ? 'pg-door--revealed' : ''} ${
                        selectedDoor !== null && outcome === OUTCOMES.BAD ? 'pg-door--bad' : ''
                      } ${selectedDoor !== null && outcome === OUTCOMES.GOOD ? 'pg-door--good' : ''} ${
                        selectedDoor !== null && outcome === OUTCOMES.NEUTRAL ? 'pg-door--neutral' : ''
                      }`}
                      onClick={() => selectDoor(index)}
                      disabled={selectedDoor !== null}
                      type="button"
                    >
                      {getDoorContent(index)}
                    </button>
                  ))}
                </div>

                {/* Action Buttons - Next Room or Cash Out */}
                {gameState === 'playing' && waitingForNext && lives > 0 && (
                  <div className="pg-action-buttons">
                    <button className="pg-next-room-btn" onClick={nextRoom} type="button">
                      <ArrowRight size={18} />
                      Next Room
                    </button>
                    <button className="pg-cashout-btn" onClick={cashOut} type="button">
                      <Coins size={18} />
                      Cash Out ${potentialWinnings.toLocaleString()}
                    </button>
                  </div>
                )}

                {/* Cash Out Button (before selection) */}
                {gameState === 'playing' && !waitingForNext && (
                  <button className="pg-cashout-btn" onClick={cashOut} type="button">
                    <Coins size={18} />
                    Cash Out ${potentialWinnings.toLocaleString()}
                  </button>
                )}

                {/* Game Over / Play Again */}
                {gameState === 'ended' && (
                  <div className="pg-end-screen">
                    {lives <= 0 ? (
                      <>
                        <Skull size={64} className="pg-end-icon pg-end-icon--loss" />
                        <h2 className="pg-end-title">Game Over!</h2>
                        <p className="pg-end-text">You ran out of lives and lost your bet.</p>
                      </>
                    ) : (
                      <>
                        <Sparkles size={64} className="pg-end-icon pg-end-icon--win" />
                        <h2 className="pg-end-title">Cashed Out!</h2>
                        <p className="pg-end-text">
                          You won ${potentialWinnings.toLocaleString()} with a {multiplier.toFixed(2)}x multiplier!
                        </p>
                      </>
                    )}
                    <button className="pg-play-again-btn" onClick={resetGame} type="button">
                      <RotateCcw size={18} />
                      Play Again
                    </button>
                  </div>
                )}
              </div>

              {/* History */}
              {history.length > 0 && (
                <div className="pg-history">
                  <h4 className="pg-history-title">Journey</h4>
                  <div className="pg-history-list">
                    {history.map((entry, i) => {
                      const config = OUTCOME_CONFIG[entry.outcome]
                      const Icon = config.icon
                      return (
                        <div key={i} className="pg-history-item">
                          <Icon size={14} style={{ color: config.color }} />
                          <span className="pg-history-room">Room {entry.room}</span>
                          <span className="pg-history-multiplier">{entry.multiplier}x</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
