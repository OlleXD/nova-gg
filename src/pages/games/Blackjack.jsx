import { useState, useRef, useCallback } from 'react'
import useStore from '../../store/useStore'
import { QUICK_BET_AMOUNTS, addToBetString } from '../../constants/quickBets'
import {
  playBlackjackCardDeal,
  playBlackjackNatural,
  playBlackjackWin,
  playBlackjackLose,
  playBlackjackPush,
  playBlackjackStand,
  playBlackjackReveal,
} from '../../utils/gameAudio'

const fmt = (v) => '$' + v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const SUITS = ['♠', '♥', '♦', '♣']
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

function createShoe() {
  const shoe = []
  for (let d = 0; d < 6; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        shoe.push({ rank, suit })
      }
    }
  }
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shoe[i], shoe[j]] = [shoe[j], shoe[i]]
  }
  return shoe
}

function cardValue(rank) {
  if (rank === 'A') return 11
  if (['K', 'Q', 'J'].includes(rank)) return 10
  return parseInt(rank, 10)
}

function handTotal(cards) {
  let total = 0
  let aces = 0
  for (const c of cards) {
    total += cardValue(c.rank)
    if (c.rank === 'A') aces++
  }
  while (total > 21 && aces > 0) {
    total -= 10
    aces--
  }
  return total
}

function isBlackjack(cards) {
  return cards.length === 2 && handTotal(cards) === 21
}

function isRed(suit) {
  return suit === '♥' || suit === '♦'
}

function DeckStack({ remaining }) {
  const layers = 5
  return (
    <div className="bj-deck-stack" aria-hidden>
      {Array.from({ length: layers }, (_, i) => (
        <div key={i} className="bj-deck-layer" style={{ '--i': i }} />
      ))}
      <div className="bj-deck-badge">{remaining > 999 ? '999+' : remaining}</div>
    </div>
  )
}

/** staggerIdx 0–3: turordning vid första given P,D,P,D; övriga kort 0 */
function PlayingCard({ card, staggerIdx = 0, dealing }) {
  if (card.facedown) {
    return (
      <div
        className={`bj-card bj-card--back ${dealing ? 'bj-card--deal-in' : ''}`}
        style={{ '--stagger': staggerIdx }}
      >
        <div className="bj-card-back-art" />
      </div>
    )
  }
  const red = isRed(card.suit)
  return (
    <div
      className={`bj-card bj-card--face ${red ? 'bj-card--red' : 'bj-card--black'} ${
        dealing ? 'bj-card--deal-in' : ''
      }`}
      style={{ '--stagger': staggerIdx }}
    >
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

export default function Blackjack() {
  const balance = useStore((s) => s.balance)
  const addFunds = useStore((s) => s.addFunds)

  const [bet, setBet] = useState('10.00')
  const [phase, setPhase] = useState('betting')
  const [playerHand, setPlayerHand] = useState([])
  const [dealerHand, setDealerHand] = useState([])
  const [resultText, setResultText] = useState('')
  const [resultClass, setResultClass] = useState('')
  const [doubled, setDoubled] = useState(false)
  const [dealGeneration, setDealGeneration] = useState(0)

  const shoeRef = useRef(createShoe())
  const [shoeRemaining, setShoeRemaining] = useState(() => shoeRef.current.length)
  const betRef = useRef(0)

  const syncShoeCount = useCallback(() => {
    setShoeRemaining(shoeRef.current.length)
  }, [])

  const drawCard = useCallback(() => {
    if (shoeRef.current.length < 30) {
      shoeRef.current = createShoe()
    }
    const c = shoeRef.current.pop()
    setShoeRemaining(shoeRef.current.length)
    return c
  }, [])

  const resolveGame = useCallback(
    (pHand, dHand, currentBet) => {
      const pTotal = handTotal(pHand)
      const dTotal = handTotal(dHand)
      const pBJ = isBlackjack(pHand)
      const dBJ = isBlackjack(dHand)

      if (pBJ && dBJ) {
        addFunds(currentBet)
        setResultText('Push')
        setResultClass('push')
        playBlackjackPush()
      } else if (pBJ) {
        const win = currentBet * 2.5
        addFunds(win)
        setResultText('Blackjack!')
        setResultClass('blackjack')
        playBlackjackNatural()
      } else if (dBJ) {
        setResultText('Dealer blackjack')
        setResultClass('lose')
        playBlackjackLose()
      } else if (pTotal > 21) {
        setResultText('Bust')
        setResultClass('lose')
        playBlackjackLose()
      } else if (dTotal > 21) {
        addFunds(currentBet * 2)
        setResultText('You win')
        setResultClass('win')
        playBlackjackWin()
      } else if (pTotal > dTotal) {
        addFunds(currentBet * 2)
        setResultText('You win')
        setResultClass('win')
        playBlackjackWin()
      } else if (pTotal < dTotal) {
        setResultText('Dealer wins')
        setResultClass('lose')
        playBlackjackLose()
      } else {
        addFunds(currentBet)
        setResultText('Push')
        setResultClass('push')
        playBlackjackPush()
      }
      setPhase('done')
    },
    [addFunds]
  )

  const dealerPlay = useCallback(
    (dHand, pHand, currentBet) => {
      const run = async () => {
        playBlackjackReveal()
        await new Promise((r) => setTimeout(r, 420))
        let current = [...dHand]
        while (handTotal(current) < 17) {
          await new Promise((r) => setTimeout(r, 520))
          current.push(drawCard())
          setDealerHand([...current])
          playBlackjackCardDeal()
        }
        resolveGame(pHand, current, currentBet)
      }
      void run()
    },
    [drawCard, resolveGame]
  )

  const deal = () => {
    const b = parseFloat(bet)
    if (!b || b <= 0 || b > balance) return
    betRef.current = b
    addFunds(-b)

    const p = [drawCard(), drawCard()]
    const d = [drawCard(), drawCard()]

    setDealGeneration((g) => g + 1)
    setPlayerHand(p)
    setDealerHand(d)
    setResultText('')
    setResultClass('')
    setDoubled(false)

    /* P, D, P, D — korta ljud i takt med utdelning från leken */
    ;[0, 100, 200, 300].forEach((ms) => setTimeout(() => playBlackjackCardDeal(), ms))

    if (isBlackjack(p) || isBlackjack(d)) {
      setPhase('done')
      resolveGame(p, d, b)
    } else {
      setPhase('playing')
    }
  }

  const hit = () => {
    if (phase !== 'playing') return
    const newHand = [...playerHand, drawCard()]
    setPlayerHand(newHand)
    playBlackjackCardDeal()
    if (handTotal(newHand) > 21) {
      setPhase('done')
      setResultText('Bust')
      setResultClass('lose')
      playBlackjackLose()
    }
  }

  const stand = () => {
    if (phase !== 'playing') return
    playBlackjackStand()
    setPhase('dealer')
    dealerPlay(dealerHand, playerHand, betRef.current)
  }

  const double = () => {
    if (phase !== 'playing' || playerHand.length !== 2) return
    const extra = betRef.current
    if (extra > balance) return
    addFunds(-extra)
    betRef.current *= 2
    setDoubled(true)

    const newHand = [...playerHand, drawCard()]
    setPlayerHand(newHand)
    playBlackjackCardDeal()

    if (handTotal(newHand) > 21) {
      setPhase('done')
      setResultText('Bust')
      setResultClass('lose')
      playBlackjackLose()
    } else {
      setPhase('dealer')
      dealerPlay(dealerHand, newHand, betRef.current)
    }
  }

  const showDealerFull = phase === 'done' || phase === 'dealer'
  const dealerDisplay = showDealerFull
    ? dealerHand
    : dealerHand.map((c, i) => (i === 1 ? { ...c, facedown: true } : c))

  const visibleDealerTotal = showDealerFull
    ? handTotal(dealerHand)
    : dealerHand[0]
      ? cardValue(dealerHand[0].rank)
      : 0

  const cap = Math.max(0, Math.floor(balance * 100) / 100)

  return (
    <div className="bj-page">
      <div className="bj-shell">
        <section className="bj-felt" aria-label="Blackjack table">
          <div className="bj-felt-rim" />
          <div className="bj-felt-surface">
            <header className="bj-felt-head">
              <div className="bj-felt-title">
                <span className="bj-felt-title-main">Blackjack</span>
                <span className="bj-felt-title-sub">Nova Original · 6-deck shoe</span>
              </div>
              <div className="bj-felt-balance">
                <span className="bj-felt-balance-lbl">Balance</span>
                <span className="bj-felt-balance-val">{fmt(balance)}</span>
              </div>
            </header>

            <div className="bj-felt-layout">
              <div className="bj-deck-column">
                <div className="bj-deck-wrap">
                  <DeckStack remaining={shoeRemaining} />
                  <p className="bj-deck-caption">Cards dealt from shoe</p>
                </div>
              </div>

              <div className="bj-play-column">
                <div className="bj-spot bj-spot--dealer">
                  <div className="bj-spot-head">
                    <span className="bj-spot-label">Dealer</span>
                    {dealerHand.length > 0 && (
                      <span className="bj-spot-total">
                        {visibleDealerTotal}
                        {!showDealerFull && dealerHand.length > 1 ? ' +?' : ''}
                      </span>
                    )}
                  </div>
                  <div className="bj-card-row">
                    {dealerDisplay.map((c, i) => (
                      <PlayingCard
                        key={`d-${dealGeneration}-${i}-${c.facedown ? 'h' : `${c.rank}${c.suit}`}`}
                        card={c}
                        staggerIdx={i < 2 ? (i === 0 ? 1 : 3) : 0}
                        dealing={phase !== 'betting' && phase !== 'done'}
                      />
                    ))}
                  </div>
                </div>

                <div className="bj-felt-divider" role="presentation" />

                <div className="bj-spot bj-spot--player">
                  <div className="bj-spot-head">
                    <span className="bj-spot-label">Your hand</span>
                    {playerHand.length > 0 && (
                      <span className="bj-spot-total">{handTotal(playerHand)}</span>
                    )}
                    {doubled && <span className="bj-badge">Doubled</span>}
                  </div>
                  <div className="bj-card-row">
                    {playerHand.map((c, i) => (
                      <PlayingCard
                        key={`p-${dealGeneration}-${i}-${c.rank}${c.suit}`}
                        card={c}
                        staggerIdx={i < 2 ? (i === 0 ? 0 : 2) : 0}
                        dealing={phase !== 'betting' && phase !== 'done'}
                      />
                    ))}
                  </div>
                </div>

                {resultText && (
                  <div className={`bj-result-banner ${resultClass}`} role="status">
                    {resultText}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <aside className="bj-rail" aria-label="Controls and bet">
          <div className="bj-rail-block">
            <p className="bj-rail-label">Actions</p>
            <div className="bj-actions">
              <button type="button" className="bj-act hit" onClick={hit} disabled={phase !== 'playing'}>
                Hit
              </button>
              <button type="button" className="bj-act stand" onClick={stand} disabled={phase !== 'playing'}>
                Stand
              </button>
              <button
                type="button"
                className="bj-act double"
                onClick={double}
                disabled={phase !== 'playing' || playerHand.length !== 2 || betRef.current > balance}
              >
                Double
              </button>
            </div>
          </div>

          <div className="bj-rail-block bj-rail-block--bet">
            <p className="bj-rail-label">Bet amount</p>
            <div className="bj-amt-row">
              <div className="bj-amt-wrap">
                <span className="bj-dollar">$</span>
                <input
                  className="bj-amt"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={bet}
                  onChange={(e) => setBet(e.target.value)}
                  disabled={phase === 'playing' || phase === 'dealer'}
                />
              </div>
              {(parseFloat(String(bet).replace(/,/g, '')) || 0) > 0 &&
                (phase === 'betting' || phase === 'done') && (
                  <button
                    type="button"
                    className="og-clear-bet-x og-clear-bet-x--h52"
                    onClick={() => setBet('0.00')}
                    aria-label="Clear bet"
                  >
                    &times;
                  </button>
                )}
            </div>
            <div className="bj-qbs">
              {QUICK_BET_AMOUNTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="bj-qb"
                  onClick={() =>
                    (phase === 'betting' || phase === 'done') &&
                    setBet(addToBetString(bet, q, cap))
                  }
                  disabled={phase === 'playing' || phase === 'dealer'}
                >
                  +${q}
                </button>
              ))}
              <button
                type="button"
                className="bj-qb"
                onClick={() =>
                  (phase === 'betting' || phase === 'done') && setBet(cap.toFixed(2))
                }
                disabled={phase === 'playing' || phase === 'dealer'}
              >
                MAX
              </button>
            </div>
            <button
              type="button"
              className="bj-deal"
              onClick={deal}
              disabled={
                phase === 'playing' ||
                phase === 'dealer' ||
                !parseFloat(bet) ||
                parseFloat(bet) > balance
              }
            >
              {phase === 'done' ? 'New hand' : 'Deal'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
