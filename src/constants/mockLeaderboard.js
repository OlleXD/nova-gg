const playerSuffix = () => Math.floor(1000 + Math.random() * 9000)
const youName = `You (Player_${playerSuffix()})`
const names = [
  'NovaKing', 'LuckyByte', 'AceWhale', 'CryptoCat', 'PixelAce',
  'GoldRush', 'NightSpin', 'BetForge', 'MoonStack', 'DiceLord',
  'RogueChip', 'VantaWin', 'RiftRoll', 'MintEdge', 'ZeroHouse',
  'FlareJet', 'StoneLuck', 'TurboPot', 'LuxSpin', 'NeonMint',
]
const games = ['Crash', 'Mines', 'Dice', 'Roulette', 'Upgrader', 'Blackjack', 'Plinko']

const money = (n) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`

const rowName = (idx) => (idx === 7 ? youName : names[idx % names.length])

export const biggestWins = Array.from({ length: 20 }, (_, i) => {
  const payoutN = 25000 - i * 900 - Math.floor(Math.random() * 450)
  return {
    rank: i + 1,
    player: rowName(i),
    game: games[i % games.length],
    multiplier: `${(1.5 + Math.random() * 48.5).toFixed(2)}x`,
    payout: money(Math.max(50, payoutN)),
    payoutValue: Math.max(50, payoutN),
  }
}).sort((a, b) => b.payoutValue - a.payoutValue).map((r, i) => ({ ...r, rank: i + 1 }))

export const longestStreak = Array.from({ length: 20 }, (_, i) => {
  const streakDays = Math.max(12, 247 - i * 11)
  const level = Math.max(1, 92 - i * 4)
  return {
    rank: i + 1,
    player: rowName(i),
    streakDays,
    level,
  }
})

export const weeklyXP = Array.from({ length: 20 }, (_, i) => {
  const xp = Math.max(1200, 98000 - i * 3900 - Math.floor(Math.random() * 1200))
  const level = Math.max(1, 88 - i * 4)
  return {
    rank: i + 1,
    player: rowName(i),
    xp,
    level,
  }
})

