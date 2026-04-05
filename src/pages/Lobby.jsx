import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Swords, Table2 } from 'lucide-react'
import useStore from '../store/useStore'
import { playUiGameNavClick } from '../utils/gameAudio'

const games = [
  { name: 'Crash', path: '/game/crash', art: '/lobby/games/crash.svg', cls: 'gt-crash', playing: 418, mult: '12.4×' },
  { name: 'Mines', path: '/game/mines', art: '/lobby/games/mines.svg', cls: 'gt-mines', playing: 761, mult: '3.2×' },
  { name: 'Roulette', path: '/game/roulette', art: '/lobby/games/roulette.svg', cls: 'gt-roulette', playing: 892, mult: '14×' },
  { name: 'Upgrader', path: '/game/upgrader', art: '/lobby/games/upgrader.svg', cls: 'gt-upgrader', playing: 324, mult: '10×' },
  { name: 'Dice', path: '/game/dice', art: '/lobby/games/dice.svg', cls: 'gt-dice', playing: 567, mult: '9.6×' },
  { name: 'Blackjack', path: '/game/blackjack', art: '/lobby/games/blackjack.svg', cls: 'gt-blackjack', playing: 283, mult: '2×' },
]

const bets = [
  { player: 'xKnight42', game: 'Crash', mult: '4.20×', win: true, payout: '+$840.00' },
  { player: 'LuckyAce', game: 'Mines', mult: '1.50×', win: true, payout: '+$150.00' },
  { player: 'DarkMatter', game: 'Roulette', mult: '0.00×', win: false, payout: '-$500.00' },
  { player: 'NovaQueen', game: 'Dice', mult: '9.60×', win: true, payout: '+$1,920.00' },
  { player: 'ShadowBet', game: 'Blackjack', mult: '0.50×', win: false, payout: '-$250.00' },
]

export default function Lobby() {
  const nav = useNavigate()
  const isLoggedIn = useStore((s) => s.isLoggedIn)
  const setAuthModal = useStore((s) => s.setAuthModal)
  const [nowTs, setNowTs] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const happyHour = useMemo(() => {
    const now = new Date(nowTs)
    const m = now.getMinutes()
    const s = now.getSeconds()
    const ms = now.getMilliseconds()
    if (m % 5 !== 0) return null
    const elapsedMs = s * 1000 + ms
    if (elapsedMs >= 10_000) return null
    return { endsAt: nowTs - elapsedMs + 10_000 }
  }, [nowTs])

  const fmt = (ms) => {
    const total = Math.max(0, Math.floor(ms / 1000))
    const h = String(Math.floor(total / 3600)).padStart(2, '0')
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
    const s = String(total % 60).padStart(2, '0')
    return `${h}:${m}:${s}`
  }

  return (
    <div className="lobby-page">
      {happyHour && (
        <div className="happy-hour-banner" role="status">
          <span className="happy-hour-banner__ico" aria-hidden>🎉</span>
          <span>
            Happy Hour active — <strong>2× XP</strong> for{' '}
            <span className="happy-hour-banner__time">{fmt(happyHour.endsAt - nowTs)}</span>
          </span>
        </div>
      )}
      <div className="lobby-hero-row">
        <div className="banner lobby-hero-banner">
          <div className="banner-left">
            <div className="banner-shine" aria-hidden />
            <div className="banner-chip">
              <span className="chip-dot" />
              Welcome offer
            </div>
            <h1 className="lobby-banner-title">
              100% deposit match
              <br />
              up to $500
            </h1>
            <p className="lobby-banner-lead">
              Double your first deposit instantly. Start playing with up to $500 in bonus funds.
            </p>
            <div className="banner-btns">
              <button type="button" className="btn-primary" onClick={() => setAuthModal('signup')}>
                Claim bonus
              </button>
              <button type="button" className="btn-dim" onClick={() => setAuthModal('login')}>
                Learn more
              </button>
            </div>
          </div>
          <div className="banner-right" aria-hidden>
            <div className="banner-hero-art">
              <img
                className="banner-hero-img banner-hero-person"
                src="/lobby/bonus-person.png"
                alt=""
                loading="eager"
                decoding="async"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          className="lobby-category-tile lobby-category-tile--pvp"
          onClick={() => {
            playUiGameNavClick()
            if (!isLoggedIn) setAuthModal('signup')
            else nav('/game/crash')
          }}
        >
          <span className="lobby-category-tile__icon-wrap" aria-hidden>
            <Swords size={26} strokeWidth={2} />
          </span>
          <span className="lobby-category-tile__label">PVP games</span>
          <span className="lobby-category-tile__hint">Duels, ladders &amp; live rooms</span>
        </button>

        <button
          type="button"
          className="lobby-category-tile lobby-category-tile--classic"
          onClick={() => {
            playUiGameNavClick()
            if (!isLoggedIn) setAuthModal('signup')
            else nav('/game/roulette')
          }}
        >
          <span className="lobby-category-tile__icon-wrap" aria-hidden>
            <Table2 size={26} strokeWidth={2} />
          </span>
          <span className="lobby-category-tile__label">Original games</span>
          <span className="lobby-category-tile__hint">Roulette, blackjack &amp; tables</span>
        </button>
      </div>

      <div className="sec-hd">
        <h2 className="sec-title">Original games</h2>
        <button
          type="button"
          className="sec-link sec-link--btn"
          onClick={() => {
            playUiGameNavClick()
            if (!isLoggedIn) setAuthModal('login')
            else nav('/game/dice')
          }}
        >
          View all →
        </button>
      </div>

      <div className="ggrid">
        {games.map((g) => (
            <button
              key={g.name}
              type="button"
              className="gc"
              onClick={() => {
                playUiGameNavClick()
                if (!isLoggedIn) setAuthModal('signup')
                else nav(g.path)
              }}
              aria-label={`Open ${g.name}`}
            >
              <div className={`gt ${g.cls}`}>
                <span className="gt-shine" aria-hidden />
                <img className="gt-art" src={g.art} alt={g.name} width={200} height={120} loading="lazy" decoding="async" />
              </div>
              <div className="glive">
                <span className="glive-dot" aria-hidden>
                  ●
                </span>{' '}
                {g.playing} playing
              </div>
              <div className="gbot">
                <span className="gc-name">{g.name}</span>
                <span className="gc-mult">{g.mult}</span>
              </div>
              <span className="gc-sub">Nova Original</span>
            </button>
        ))}
      </div>

      <div className="sec-hd lobby-sec-hd--after-grid">
        <h2 className="sec-title">All bets</h2>
      </div>

      <div className="btable">
        <div className="bth">
          <span>Player</span>
          <span>Game</span>
          <span>Multiplier</span>
          <span>Payout</span>
        </div>
        {bets.map((b, i) => (
          <div className="br" key={i}>
            <span className="bu">{b.player}</span>
            <span>{b.game}</span>
            <span>
              <span className={`mpill ${b.win ? 'mg' : 'mr'}`}>{b.mult}</span>
            </span>
            <span style={{ color: b.win ? 'var(--green)' : 'var(--red)' }}>{b.payout}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
