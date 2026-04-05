export const MOCK_EVENTS = [
  {
    id: 'happy_hour_1',
    type: 'happy_hour',
    name: 'Happy Hour',
    description: 'Double XP on all games! Earn 2× XP on every bet placed.',
    reward: '2× XP for all players',
    endsAt: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
    active: true,
    effect: 'xp_double',
  },
  {
    id: 'tournament_1',
    type: 'tournament',
    name: 'Weekly Tournament',
    description: 'Compete for your share of the $5,000 prize pool. Points by wager volume.',
    reward: 'Prize pool: $5,000 split across top 10 players',
    startsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    active: false,
  },
  {
    id: 'boss_battle_1',
    type: 'boss_battle',
    name: 'Boss Battle: The Vault',
    description: 'Community must reach 500,000× combined multiplier before time runs out.',
    reward: '$50 cash bonus for all participating players',
    startsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    active: false,
    communityGoal: 500000,
    communityProgress: 0,
  },
]

