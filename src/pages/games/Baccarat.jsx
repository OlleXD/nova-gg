import { useState, useCallback, useEffect, useRef } from 'react'
import { Sparkles, RotateCcw, Trash2 } from 'lucide-react'
import useStore from '../../store/useStore'
import {
  playBlackjackCardDeal,
  playBlackjackWin,
  playBlackjackLose,
  playBlackjackPush,
} from '../../utils/gameAudio'

const CARD_VALUES = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
  '10': 0, 'J': 0, 'Q': 0, 'K': 0, 'A': 1
}

const SUITS = ['♠', '♥', '♦', '♣']
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

const BET_TYPES = { PLAYER: 'player', BANKER: 'banker', TIE: 'tie' }
const BET_PAYOUTS = { [BET_TYPES.PLAYER]: 1, [BET_TYPES.BANKER]: 0.95, [BET_TYPES.TIE]: 8 }
const CHIP_VALUES = [1, 5, 25, 100, 500]
const fmt = (v) => '$' + v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

function createShoe() {
  const shoe = []
  for (let d = 0; d < 6; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        shoe.push({ suit, rank, value: CARD_VALUES[rank] })
      }
    }
  }
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shoe[i], shoe[j]] = [shoe[j], shoe[i]]
  }
  return shoe
}

const calculateHandValue = (hand) => {
  const sum = hand.reduce((acc, card) => acc + card.value, 0)
  return sum % 10
}

const isNatural = (handValue) => handValue >= 8
const shouldPlayerDraw = (handValue) => handValue <= 5

const shouldBankerDraw = (bankerValue, playerThirdCard) => {
  if (bankerValue >= 7) return false
  if (bankerValue <= 2) return true
  if (playerThirdCard === null) return bankerValue <= 5
  const p3 = playerThirdCard.value
  switch (bankerValue) {
    case 3: return p3 !== 8
    case 4: return [2, 3, 4, 5, 6, 7].includes(p3)
    case 5: return [4, 5, 6, 7].includes(p3)
    case 6: return [6, 7].includes(p3)
    default: return false
  }
}

function isRed(suit) { return suit === '♥' || suit === '♦' }

function DeckStack({ remaining }) {
  return (
    <div className="bj-deck-stack" aria-hidden>
      {[0,1,2,3,4].map(i => (
        <div key={i} className="bj-deck-layer" style={{ '--i': i }} />
      ))}
      <div className="bj-deck-badge">{remaining > 999 ? '999+' : remaining}</div>
    </div>
  )
}

function PlayingCard({ card, staggerIdx = 0, dealing }) {
  return (
    <div className={`bj-card bj-card--face ${isRed(card.suit) ? 'bj-card--red' : 'bj-card--black'} ${dealing ? 'bj-card--deal-in' : ''}`}
      style={{ '--stagger': staggerIdx }}>
      <div className="bj-card-corner bj-card-corner--tl">
        <span className="bj-card-rank">{card.rank}</span>
        <span className="bj-card-suit">{card.suit}</span>
      </div>
      <div className="bj-card-center">{card.suit}</div>
      <div className="bj-card-corner bj-card-corner--br">
        <span className="bj-card-rank">{card.rank}</span>
        <span className="bj-card-suit">{card.suit}</span>
      </div>
    </div>
  )
}

export default function Baccarat() {
  const balance = useStore((s) => s.balance)
  const addFunds = useStore((s) => s.addFunds)
  const addToast = useStore((s) => s.addToast)
  const addXP = useStore((s) => s.addXP)

  const [gameState, setGameState] = useState('betting')
  const [playerHand, setPlayerHand] = useState([])
  const [bankerHand, setBankerHand] = useState([])
  const [playerHandValue, setPlayerHandValue] = useState(0)
  const [bankerHandValue, setBankerHandValue] = useState(0)
  const [bets, setBets] = useState({ [BET_TYPES.PLAYER]: 0, [BET_TYPES.BANKER]: 0, [BET_TYPES.TIE]: 0 })
  const [selectedChip, setSelectedChip] = useState(5)
  const [statusText, setStatusText] = useState('Place your bet on Player, Banker, or Tie')
  const [history, setHistory] = useState([])
  const [winningBet, setWinningBet] = useState(null)
  const [dealGeneration, setDealGeneration] = useState(0)

  const shoeRef = useRef(createShoe())
  const [shoeRemaining, setShoeRemaining] = useState(() => shoeRef.current.length)
  const totalBetRef = useRef(0)

  const drawCard = useCallback(() => {
    if (shoeRef.current.length < 20) shoeRef.current = createShoe()
    const c = shoeRef.current.pop()
    setShoeRemaining(shoeRef.current.length)
    return c
  }, [])

  const totalBet = bets[BET_TYPES.PLAYER] + bets[BET_TYPES.BANKER] + bets[BET_TYPES.TIE]

  const resetGame = useCallback(() => {
    setGameState('betting')
    setPlayerHand([])
    setBankerHand([])
    setPlayerHandValue(0)
    setBankerHandValue(0)
    setBets({ [BET_TYPES.PLAYER]: 0, [BET_TYPES.BANKER]: 0, [BET_TYPES.TIE]: 0 })
    setStatusText('Place your bet on Player, Banker, or Tie')
    setWinningBet(null)
  }, [])

  const placeBet = (type) => {
    if (gameState !== 'betting') return
    if (balance < selectedChip) {
      addToast('Insufficient balance', 'error')
      return
    }
    const newBets = { [BET_TYPES.PLAYER]: 0, [BET_TYPES.BANKER]: 0, [BET_TYPES.TIE]: 0 }
    newBets[type] = selectedChip
    setBets(newBets)
    setStatusText(`Bet $${selectedChip} on ${type.toUpperCase()}`)
  }

  const clearBets = () => {
    if (gameState !== 'betting') return
    setBets({ [BET_TYPES.PLAYER]: 0, [BET_TYPES.BANKER]: 0, [BET_TYPES.TIE]: 0 })
    setStatusText('Place your bet on Player, Banker, or Tie')
  }

  const finishGame = (pHand, bHand, pValue, bValue) => {
    let winner = null
    if (pValue > bValue) winner = BET_TYPES.PLAYER
    else if (bValue > pValue) winner = BET_TYPES.BANKER
    else winner = BET_TYPES.TIE

    setWinningBet(winner)
    let winnings = 0
    let profit = -totalBetRef.current

    if (winner === BET_TYPES.PLAYER && bets[BET_TYPES.PLAYER] > 0) {
      winnings = bets[BET_TYPES.PLAYER] * BET_PAYOUTS[BET_TYPES.PLAYER]
      profit = winnings
      playBlackjackWin()
    } else if (winner === BET_TYPES.BANKER && bets[BET_TYPES.BANKER] > 0) {
      winnings = bets[BET_TYPES.BANKER] * BET_PAYOUTS[BET_TYPES.BANKER]
      profit = winnings
      playBlackjackWin()
    } else if (winner === BET_TYPES.TIE && bets[BET_TYPES.TIE] > 0) {
      winnings = bets[BET_TYPES.TIE] * BET_PAYOUTS[BET_TYPES.TIE]
      profit = winnings
      playBlackjackWin()
    } else if (winner === BET_TYPES.TIE && (bets[BET_TYPES.PLAYER] > 0 || bets[BET_TYPES.BANKER] > 0)) {
      const pushAmount = bets[BET_TYPES.PLAYER] + bets[BET_TYPES.BANKER]
      winnings = pushAmount
      profit = 0
      playBlackjackPush()
    } else {
      playBlackjackLose()
    }

    if (winnings > 0) addFunds(winnings)
    if (profit > 0) addXP(Math.floor(profit * 0.5))

    if (winner === BET_TYPES.PLAYER) {
      setStatusText('Player wins!')
      addToast(`Player wins! You won $${Math.floor(winnings).toLocaleString()}`, 'success')
    } else if (winner === BET_TYPES.BANKER) {
      setStatusText('Banker wins!')
      addToast(`Banker wins! You won $${Math.floor(winnings).toLocaleString()}`, 'success')
    } else {
      setStatusText('Tie!')
      if (bets[BET_TYPES.TIE] > 0) {
        addToast(`Tie! You won $${Math.floor(winnings).toLocaleString()}`, 'success')
      } else {
        addToast('Tie! Your Player/Banker bet is returned', 'info')
      }
    }

    setHistory(prev => [{ winner, playerValue: pValue, bankerValue: bValue }, ...prev].slice(0, 20))
    setGameState('finished')
  }

  const checkForThirdCards = async (pHand, bHand) => {
    const pValue = calculateHandValue(pHand)
    const bValue = calculateHandValue(bHand)
    setPlayerHandValue(pValue)
    setBankerHandValue(bValue)

    if (isNatural(pValue) || isNatural(bValue)) {
      setTimeout(() => finishGame(pHand, bHand, pValue, bValue), 800)
      return
    }

    let finalPlayerHand = [...pHand]
    let finalBankerHand = [...bHand]
    let finalPlayerValue = pValue
    let finalBankerValue = bValue
    let playerThirdCard = null

    if (shouldPlayerDraw(pValue)) {
      setStatusText('Player draws third card...')
      await new Promise(r => setTimeout(r, 600))
      playerThirdCard = drawCard()
      finalPlayerHand = [...pHand, playerThirdCard]
      finalPlayerValue = calculateHandValue(finalPlayerHand)
      setPlayerHand(finalPlayerHand)
      setPlayerHandValue(finalPlayerValue)
      playBlackjackCardDeal()
      await new Promise(r => setTimeout(r, 400))
    }

    if (shouldBankerDraw(bValue, playerThirdCard)) {
      setStatusText('Banker draws third card...')
      await new Promise(r => setTimeout(r, 600))
      const bankerThirdCard = drawCard()
      finalBankerHand = [...bHand, bankerThirdCard]
      finalBankerValue = calculateHandValue(finalBankerHand)
      setBankerHand(finalBankerHand)
      setBankerHandValue(finalBankerValue)
      playBlackjackCardDeal()
      await new Promise(r => setTimeout(r, 400))
    }

    setTimeout(() => finishGame(finalPlayerHand, finalBankerHand, finalPlayerValue, finalBankerValue), 600)
  }

  const deal = async () => {
    if (totalBet === 0) { addToast('Please place a bet first', 'error'); return }
    if (totalBet > balance) { addToast('Insufficient balance', 'error'); return }

    totalBetRef.current = totalBet
    addFunds(-totalBet)
    setGameState('dealing')
    setStatusText('Dealing cards...')
    setDealGeneration(g => g + 1)

    const p1 = drawCard(), b1 = drawCard(), p2 = drawCard(), b2 = drawCard()

    setPlayerHand([p1]); setBankerHand([b1]); playBlackjackCardDeal()
    await new Promise(r => setTimeout(r, 400))
    setPlayerHand([p1, p2]); playBlackjackCardDeal()
    await new Promise(r => setTimeout(r, 400))
    setBankerHand([b1, b2]); playBlackjackCardDeal()
    await new Promise(r => setTimeout(r, 400))
    checkForThirdCards([p1, p2], [b1, b2])
  }

  const getHistoryColor = (winner) => {
    const map = { [BET_TYPES.PLAYER]: 'bc-history--player', [BET_TYPES.BANKER]: 'bc-history--banker', [BET_TYPES.TIE]: 'bc-history--tie' }
    return map[winner] || ''
  }

  return (
    <div className="bj-page">
      <div className="bj-shell">
        <section className="bj-felt" aria-label="Baccarat table">
          <div className="bj-felt-rim" />
          <div className="bj-felt-surface">
            <header className="bj-felt-head">
              <div className="bj-felt-title">
                <span className="bj-felt-title-main">Baccarat</span>
                <span className="bj-felt-title-sub">Nova Original · 6-deck shoe</span>
              </div>
              <div className="bj-felt-balance">
                <span className="bj-felt-balance-lbl">Balance</span>
                <span className="bj-felt-balance-val">{fmt(balance)}</span>
              </div>
            </header>

            {history.length > 0 && (
              <div className="bc-history-bar">
                {history.slice(0, 15).map((r, i) => (
                  <div key={i} className={`bc-history-dot ${getHistoryColor(r.winner)}`} 
                    title={`P: ${r.playerValue} - B: ${r.bankerValue}`} />
                ))}
              </div>
            )}

            <div className="bj-felt-layout">
              <div className="bj-deck-column">
                <div className="bj-deck-wrap">
                  <DeckStack remaining={shoeRemaining} />
                  <p className="bj-deck-caption">Cards dealt from shoe</p>
                </div>
              </div>

              <div className="bj-play-column">
                <div className="bc-table-area">
                  <div className="bc-hand-spot bc-hand-spot--banker">
                    <div className="bj-spot-head">
                      <span className="bj-spot-label">Banker</span>
                      {bankerHand.length > 0 && <span className="bj-spot-total">{bankerHandValue}</span>}
                    </div>
                    <div className="bj-card-row">
                      {bankerHand.map((c, i) => (
                        <PlayingCard key={`b-${dealGeneration}-${i}`} card={c}
                          staggerIdx={i < 2 ? (i === 0 ? 1 : 3) : 0}
                          dealing={gameState === 'dealing'} />
                      ))}
                    </div>
                  </div>

                  <div className="bc-center-status">
                    <div className="bc-status-text">{statusText}</div>
                    {winningBet && (
                      <div className={`bc-result-pill ${winningBet === BET_TYPES.TIE ? 'bc-result--tie' : winningBet === BET_TYPES.PLAYER ? 'bc-result--player' : 'bc-result--banker'}`}>
                        {winningBet === BET_TYPES.PLAYER && 'PLAYER WINS'}
                        {winningBet === BET_TYPES.BANKER && 'BANKER WINS'}
                        {winningBet === BET_TYPES.TIE && 'TIE'}
                      </div>
                    )}
                  </div>

                  <div className="bc-hand-spot bc-hand-spot--player">
                    <div className="bj-spot-head">
                      <span className="bj-spot-label">Player</span>
                      {playerHand.length > 0 && <span className="bj-spot-total">{playerHandValue}</span>}
                    </div>
                    <div className="bj-card-row">
                      {playerHand.map((c, i) => (
                        <PlayingCard key={`p-${dealGeneration}-${i}`} card={c}
                          staggerIdx={i < 2 ? (i === 0 ? 0 : 2) : 0}
                          dealing={gameState === 'dealing'} />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bc-betting-zones">
                  <button className={`bc-zone ${bets[BET_TYPES.PLAYER] > 0 ? 'bc-zone--active' : ''} ${gameState !== 'betting' ? 'bc-zone--disabled' : ''} ${winningBet === BET_TYPES.PLAYER ? 'bc-zone--winner' : ''}`}
                    onClick={() => placeBet(BET_TYPES.PLAYER)} disabled={gameState !== 'betting'}>
                    <span className="bc-zone-label">PLAYER</span>
                    <span className="bc-zone-odds">1:1</span>
                    {bets[BET_TYPES.PLAYER] > 0 && <span className="bc-zone-bet">${bets[BET_TYPES.PLAYER]}</span>}
                  </button>

                  <button className={`bc-zone bc-zone--tie ${bets[BET_TYPES.TIE] > 0 ? 'bc-zone--active' : ''} ${gameState !== 'betting' ? 'bc-zone--disabled' : ''} ${winningBet === BET_TYPES.TIE ? 'bc-zone--winner' : ''}`}
                    onClick={() => placeBet(BET_TYPES.TIE)} disabled={gameState !== 'betting'}>
                    <span className="bc-zone-label">TIE</span>
                    <span className="bc-zone-odds">8:1</span>
                    {bets[BET_TYPES.TIE] > 0 && <span className="bc-zone-bet">${bets[BET_TYPES.TIE]}</span>}
                  </button>

                  <button className={`bc-zone ${bets[BET_TYPES.BANKER] > 0 ? 'bc-zone--active' : ''} ${gameState !== 'betting' ? 'bc-zone--disabled' : ''} ${winningBet === BET_TYPES.BANKER ? 'bc-zone--winner' : ''}`}
                    onClick={() => placeBet(BET_TYPES.BANKER)} disabled={gameState !== 'betting'}>
                    <span className="bc-zone-label">BANKER</span>
                    <span className="bc-zone-odds">0.95:1</span>
                    {bets[BET_TYPES.BANKER] > 0 && <span className="bc-zone-bet">${bets[BET_TYPES.BANKER]}</span>}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <aside className="bj-rail" aria-label="Controls">
          <div className="bj-rail-block">
            <p className="bj-rail-label">Select chip</p>
            <div className="bc-chip-row">
              {CHIP_VALUES.map(v => (
                <button key={v} className={`bc-chip ${selectedChip === v ? 'bc-chip--selected' : ''}`}
                  onClick={() => setSelectedChip(v)} type="button">{v}</button>
              ))}
            </div>
          </div>

          <div className="bj-rail-block bj-rail-block--bet">
            <p className="bj-rail-label">Current bet</p>
            <div className="bj-amt-row">
              <div className="bj-amt-wrap">
                <span className="bj-dollar">$</span>
                <input className="bj-amt" type="text" value={totalBet > 0 ? totalBet.toFixed(2) : '0.00'} readOnly />
              </div>
              {totalBet > 0 && gameState === 'betting' && (
                <button type="button" className="og-clear-bet-x og-clear-bet-x--h52" onClick={clearBets} aria-label="Clear bet">
                  <Trash2 size={18} />
                </button>
              )}
            </div>

            {gameState === 'finished' ? (
              <button type="button" className="bj-deal" onClick={resetGame}>
                <RotateCcw size={18} /> New Round
              </button>
            ) : (
              <button type="button" className="bj-deal" onClick={deal} disabled={gameState !== 'betting' || totalBet === 0}>
                <Sparkles size={18} /> DEAL
              </button>
            )}
          </div>

          <div className="bj-rail-block">
            <p className="bj-rail-label">Rules</p>
            <div className="bc-rules">
              <p>• Bet on Player (1:1), Banker (0.95:1), or Tie (8:1)</p>
              <p>• 2 cards each, closest to 9 wins</p>
              <p>• 8 or 9 is a Natural (no more cards)</p>
              <p>• 10, J, Q, K = 0 | A = 1</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
