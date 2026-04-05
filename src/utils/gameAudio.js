import useStore from '../store/useStore'

let audioCtx = null

export const getAudioContext = () => {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  if (!audioCtx) audioCtx = new AC()
  if (audioCtx.state === 'suspended') audioCtx.resume()
  return audioCtx
}

export const getMasterGain = () => {
  const s = useStore.getState()
  if (s.soundMuted) return 0
  const v = typeof s.soundVolume === 'number' ? s.soundVolume : 1
  return Math.max(0, Math.min(1, v))
}

const withReadyAudio = (fn) => {
  const ctx = getAudioContext()
  if (!ctx) return
  if (ctx.state === 'running') {
    fn(ctx)
    return
  }
  ctx.resume().then(() => {
    if (ctx.state === 'running') fn(ctx)
  }).catch(() => {})
}

const playTone = (ctx, { freq, type = 'sine', duration = 0.12, gain = 0.06, when = 0, slideTo = null }) => {
  const mg = getMasterGain()
  if (mg <= 0) return
  const g = gain * mg
  const t0 = ctx.currentTime + when
  const osc = ctx.createOscillator()
  const gn = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + duration)
  gn.gain.setValueAtTime(0, t0)
  gn.gain.linearRampToValueAtTime(g, t0 + Math.min(0.012, duration * 0.35))
  gn.gain.linearRampToValueAtTime(0, t0 + duration)
  osc.connect(gn)
  gn.connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + duration + 0.01)
}

/** Roulette: countdown tick in last 5s (short click) */
export const playRouletteTick = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 880, type: 'square', duration: 0.04, gain: 0.045, when: 0 })
    playTone(ctx, { freq: 440, type: 'sine', duration: 0.05, gain: 0.028, when: 0.02 })
  })
}

/** Roulette: soft click when placing a bet on a color */
export const playRouletteBetClick = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 480, type: 'sine', duration: 0.038, gain: 0.032, when: 0 })
    playTone(ctx, { freq: 720, type: 'triangle', duration: 0.028, gain: 0.018, when: 0.014 })
  })
}

/** Roulette: same idea as bet click, darker / lower (removing bet) */
export const playRouletteBetRemove = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 220, type: 'sine', duration: 0.04, gain: 0.034, when: 0 })
    playTone(ctx, { freq: 340, type: 'triangle', duration: 0.03, gain: 0.02, when: 0.015 })
  })
}

/** Roulette: each tile passing the pointer during spin (light click) */
export const playRouletteStripTick = (whenOffset = 0) => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 1400, type: 'square', duration: 0.012, gain: 0.02, when: whenOffset })
    playTone(ctx, { freq: 620, type: 'triangle', duration: 0.014, gain: 0.012, when: whenOffset + 0.004 })
  })
}

/** Roulette: winning bet (bright bell-like shimmer) */
export const playRouletteWin = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 988, type: 'sine', duration: 0.07, gain: 0.09, when: 0 })
    playTone(ctx, { freq: 1319, type: 'sine', duration: 0.08, gain: 0.08, when: 0.05 })
    playTone(ctx, { freq: 1760, type: 'triangle', duration: 0.1, gain: 0.055, when: 0.1 })
    playTone(ctx, { freq: 2349, type: 'sine', duration: 0.12, gain: 0.04, when: 0.16 })
  })
}

/* ── MINES ── */
export const playMinesStart = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 360, type: 'sine', duration: 0.06, gain: 0.05, when: 0 })
    playTone(ctx, { freq: 520, type: 'triangle', duration: 0.07, gain: 0.045, when: 0.04 })
  })
}

export const playMinesGem = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 740, type: 'sine', duration: 0.045, gain: 0.065, when: 0 })
    playTone(ctx, { freq: 990, type: 'triangle', duration: 0.055, gain: 0.05, when: 0.02 })
    playTone(ctx, { freq: 1320, type: 'sine', duration: 0.06, gain: 0.035, when: 0.05 })
  })
}

/** Stepping on a mine: soft muted thud + gentle fall (distinct from bright gem / cash-out) */
export const playMinesBombHit = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 290, type: 'sine', duration: 0.1, gain: 0.078, when: 0, slideTo: 210 })
    playTone(ctx, { freq: 233, type: 'triangle', duration: 0.14, gain: 0.062, when: 0.05, slideTo: 130 })
    playTone(ctx, { freq: 370, type: 'sine', duration: 0.07, gain: 0.052, when: 0.02, slideTo: 260 })
  })
}

export const playMinesCashOut = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 620, type: 'sine', duration: 0.06, gain: 0.07, when: 0 })
    playTone(ctx, { freq: 880, type: 'triangle', duration: 0.08, gain: 0.065, when: 0.06 })
    playTone(ctx, { freq: 1180, type: 'sine', duration: 0.1, gain: 0.05, when: 0.12 })
  })
}

export const playMinesWinClear = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 784, type: 'sine', duration: 0.08, gain: 0.075, when: 0 })
    playTone(ctx, { freq: 988, type: 'sine', duration: 0.09, gain: 0.07, when: 0.07 })
    playTone(ctx, { freq: 1319, type: 'triangle', duration: 0.12, gain: 0.055, when: 0.14 })
  })
}

/* ── DICE ── */
export const playDiceWin = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 660, type: 'sine', duration: 0.06, gain: 0.07, when: 0 })
    playTone(ctx, { freq: 880, type: 'triangle', duration: 0.08, gain: 0.065, when: 0.05 })
  })
}

export const playDiceLose = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 200, type: 'sine', duration: 0.1, gain: 0.06, when: 0, slideTo: 140 })
    playTone(ctx, { freq: 280, type: 'triangle', duration: 0.08, gain: 0.04, when: 0.06 })
  })
}

/* ── CRASH ── */
export const playCrashBetLock = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 440, type: 'square', duration: 0.04, gain: 0.045, when: 0 })
    playTone(ctx, { freq: 660, type: 'sine', duration: 0.05, gain: 0.04, when: 0.02 })
  })
}

export const playCrashLaunch = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 320, type: 'sawtooth', duration: 0.35, gain: 0.09, when: 0, slideTo: 880 })
    playTone(ctx, { freq: 520, type: 'triangle', duration: 0.25, gain: 0.06, when: 0.08, slideTo: 200 })
  })
}

export const playCrashCash = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 740, type: 'sine', duration: 0.07, gain: 0.08, when: 0 })
    playTone(ctx, { freq: 1100, type: 'triangle', duration: 0.09, gain: 0.06, when: 0.05 })
    playTone(ctx, { freq: 1540, type: 'sine', duration: 0.1, gain: 0.045, when: 0.1 })
  })
}

/** Round ended on crash line (impact); `lostBet` = player had stake and did not cash in time */
export const playCrashImpact = (lostBet = false) => {
  withReadyAudio((ctx) => {
    const g = lostBet ? 0.12 : 0.07
    playTone(ctx, { freq: 150, type: 'sawtooth', duration: 0.28, gain: g, when: 0, slideTo: 45 })
    playTone(ctx, { freq: 90, type: 'square', duration: 0.2, gain: g * 0.75, when: 0.06 })
  })
}

/* ── BLACKJACK (mjuka toner; kort “swish” vid utdelning) ── */
/** Ett kort delas ut — kort, mjukt */
export const playBlackjackCardDeal = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 315, type: 'sine', duration: 0.024, gain: 0.028, when: 0 })
    playTone(ctx, { freq: 440, type: 'sine', duration: 0.02, gain: 0.02, when: 0.01 })
  })
}

export const playCardFlip = () => {
  playBlackjackCardDeal()
}

export const playBlackjackNatural = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 660, type: 'sine', duration: 0.11, gain: 0.055, when: 0 })
    playTone(ctx, { freq: 880, type: 'sine', duration: 0.12, gain: 0.048, when: 0.07 })
    playTone(ctx, { freq: 1100, type: 'triangle', duration: 0.14, gain: 0.038, when: 0.14 })
  })
}

export const playBlackjackWin = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 494, type: 'sine', duration: 0.09, gain: 0.05, when: 0 })
    playTone(ctx, { freq: 740, type: 'sine', duration: 0.1, gain: 0.045, when: 0.06 })
  })
}

export const playBlackjackLose = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 200, type: 'sine', duration: 0.14, gain: 0.045, when: 0, slideTo: 155 })
    playTone(ctx, { freq: 165, type: 'triangle', duration: 0.1, gain: 0.032, when: 0.06, slideTo: 120 })
  })
}

export const playBlackjackPush = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 370, type: 'sine', duration: 0.09, gain: 0.04, when: 0 })
    playTone(ctx, { freq: 370, type: 'sine', duration: 0.09, gain: 0.036, when: 0.1 })
  })
}

/** (Valfritt — tystare; används ej vid synkad utdelning) */
export const playBlackjackDealStart = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 300, type: 'sine', duration: 0.045, gain: 0.028, when: 0 })
  })
}

/** Stand — mjuk stöt */
export const playBlackjackStand = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 260, type: 'sine', duration: 0.055, gain: 0.032, when: 0 })
    playTone(ctx, { freq: 200, type: 'triangle', duration: 0.07, gain: 0.026, when: 0.04 })
  })
}

/** Dealer vänder hålkort */
export const playBlackjackReveal = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 360, type: 'sine', duration: 0.038, gain: 0.032, when: 0 })
    playTone(ctx, { freq: 500, type: 'sine', duration: 0.045, gain: 0.028, when: 0.03 })
  })
}

/* ── PRINCE'S GAMBLE ── */
export const playPrinceDoorOpen = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 520, type: 'sine', duration: 0.08, gain: 0.06, when: 0 })
    playTone(ctx, { freq: 660, type: 'triangle', duration: 0.1, gain: 0.05, when: 0.04 })
  })
}

export const playPrinceGoodDoor = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 880, type: 'sine', duration: 0.1, gain: 0.08, when: 0 })
    playTone(ctx, { freq: 1100, type: 'sine', duration: 0.12, gain: 0.07, when: 0.08 })
    playTone(ctx, { freq: 1320, type: 'triangle', duration: 0.15, gain: 0.06, when: 0.16 })
  })
}

export const playPrinceBadDoor = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 280, type: 'sine', duration: 0.22, gain: 0.06, when: 0, slideTo: 180 })
    playTone(ctx, { freq: 200, type: 'triangle', duration: 0.18, gain: 0.045, when: 0.08, slideTo: 140 })
  })
}

export const playPrinceCashOut = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 660, type: 'sine', duration: 0.08, gain: 0.075, when: 0 })
    playTone(ctx, { freq: 880, type: 'sine', duration: 0.1, gain: 0.07, when: 0.06 })
    playTone(ctx, { freq: 1100, type: 'triangle', duration: 0.12, gain: 0.06, when: 0.12 })
  })
}

export const playPrinceGameOver = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 220, type: 'sawtooth', duration: 0.25, gain: 0.08, when: 0, slideTo: 80 })
    playTone(ctx, { freq: 160, type: 'square', duration: 0.2, gain: 0.06, when: 0.12 })
  })
}

export const playPrinceNextRoom = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 440, type: 'sine', duration: 0.06, gain: 0.055, when: 0 })
    playTone(ctx, { freq: 550, type: 'triangle', duration: 0.08, gain: 0.045, when: 0.04 })
  })
}
export const playDiceRollStart = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 520, type: 'sine', duration: 0.05, gain: 0.055, when: 0 })
    playTone(ctx, { freq: 380, type: 'triangle', duration: 0.07, gain: 0.045, when: 0.03 })
  })
}

export const playDiceSlowRollStart = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 440, type: 'sine', duration: 0.06, gain: 0.05, when: 0 })
    playTone(ctx, { freq: 660, type: 'triangle', duration: 0.08, gain: 0.042, when: 0.05 })
  })
}

/** Ticking while slow-roll reels spin (throttle in caller ~80ms) */
export const playDiceSlowTick = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 920, type: 'square', duration: 0.014, gain: 0.026, when: 0 })
    playTone(ctx, { freq: 480, type: 'triangle', duration: 0.018, gain: 0.018, when: 0.004 })
  })
}

/* ── UPGRADER (uses master mute/volume) */
export const playUpgraderWin = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 660, type: 'triangle', duration: 0.1, gain: 0.12, when: 0 })
    playTone(ctx, { freq: 880, type: 'triangle', duration: 0.11, gain: 0.12, when: 0.11 })
    playTone(ctx, { freq: 1180, type: 'triangle', duration: 0.14, gain: 0.12, when: 0.22 })
  })
}

export const playUpgraderLose = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 220, type: 'sawtooth', duration: 0.16, gain: 0.1, when: 0, slideTo: 150 })
    playTone(ctx, { freq: 160, type: 'sawtooth', duration: 0.22, gain: 0.095, when: 0.08, slideTo: 90 })
  })
}

export const playUpgraderSpin = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 760, type: 'sawtooth', duration: 0.22, gain: 0.11, when: 0, slideTo: 210 })
    playTone(ctx, { freq: 520, type: 'triangle', duration: 0.26, gain: 0.095, when: 0.03, slideTo: 170 })
  })
}

export const playUpgraderSliderTick = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 560, type: 'sine', duration: 0.03, gain: 0.018, when: 0 })
  })
}

export const playUpgraderFlip = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 420, type: 'square', duration: 0.05, gain: 0.045, when: 0 })
    playTone(ctx, { freq: 620, type: 'square', duration: 0.05, gain: 0.04, when: 0.06 })
  })
}

/** Lobby / game tile / light UI */
export const playUiGameNavClick = () => {
  withReadyAudio((ctx) => {
    playTone(ctx, { freq: 520, type: 'sine', duration: 0.04, gain: 0.038, when: 0 })
    playTone(ctx, { freq: 780, type: 'triangle', duration: 0.035, gain: 0.028, when: 0.018 })
  })
}
