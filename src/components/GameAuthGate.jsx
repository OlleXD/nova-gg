import useStore from '../store/useStore'

export default function GameAuthGate({ children }) {
  const isLoggedIn = useStore((s) => s.isLoggedIn)
  const setAuthModal = useStore((s) => s.setAuthModal)

  return (
    <div className="game-play-shell">
      <div className={`game-play-content${!isLoggedIn ? ' game-play-content--locked' : ''}`}>{children}</div>
      {!isLoggedIn && (
        <div
          className="game-play-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="game-lock-title"
        >
          <div className="game-play-lock-card">
            <div className="game-play-lock-card__shine" aria-hidden />
            <div className="game-play-lock-card__inner">
              <p className="game-play-lock-card__eyebrow">Nova originals</p>
              <h2 id="game-lock-title" className="game-play-lock-card__title">
                Sign in to play
              </h2>
              <p className="game-play-lock-card__text">
                Browse the lobby while signed out. Place bets and use your balance after you log in or create an account.
              </p>
              <div className="game-play-lock-card__actions">
                <button
                  type="button"
                  className="game-play-lock-btn game-play-lock-btn--primary"
                  onClick={() => setAuthModal('login')}
                >
                  Log in
                </button>
                <button
                  type="button"
                  className="game-play-lock-btn game-play-lock-btn--ghost"
                  onClick={() => setAuthModal('signup')}
                >
                  Sign up
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
