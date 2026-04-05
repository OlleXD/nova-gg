/** Shared quick bet presets ($) for Crash, Mines, Roulette, Upgrader, Dice, Blackjack */
export const QUICK_BET_AMOUNTS = Object.freeze([5, 10, 25, 50, 100])

/** Add amount to current bet string; caps at `cap`, floor at 0.01 */
export function addToBetString(current, addAmount, cap) {
  const cur = parseFloat(typeof current === 'string' ? current : String(current ?? '')) || 0
  const next = Math.round((cur + addAmount) * 100) / 100
  const clamped = Math.min(Math.max(0.01, next), cap)
  return clamped.toFixed(2)
}
