import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { RECIPES } from '../constants/recipes'
import { MOCK_EVENTS } from '../constants/mockEvents'

const generatePlayerName = () => 'Player_' + Math.floor(1000 + Math.random() * 9000)
const today = () => new Date().toISOString().split('T')[0]
const DAY_MS = 24 * 60 * 60 * 1000

const MISSION_POOL = [
  { id: 'm1', game: 'crash', text: 'Play 5 rounds of Crash', goal: 5, type: 'rounds', reward: 'common', amount: 1 },
  { id: 'm2', game: 'mines', text: 'Win 3 times on Mines', goal: 3, type: 'wins', reward: 'uncommon', amount: 1 },
  { id: 'm3', game: 'dice', text: 'Wager $50 on Dice', goal: 50, type: 'wager', reward: 'common', amount: 1 },
  { id: 'm4', game: 'roulette', text: 'Place 10 bets on Roulette', goal: 10, type: 'rounds', reward: 'uncommon', amount: 1 },
  { id: 'm5', game: 'any', text: 'Wager $100 total today', goal: 100, type: 'wager', reward: 'xp', amount: 500 },
  { id: 'm6', game: 'crash', text: 'Reach 3x multiplier on Crash', goal: 1, type: 'mult', reward: 'common', amount: 2 },
  { id: 'm7', game: 'mines', text: 'Play 10 rounds of Mines', goal: 10, type: 'rounds', reward: 'common', amount: 1 },
  { id: 'm8', game: 'any', text: 'Win 5 times on any game', goal: 5, type: 'wins', reward: 'uncommon', amount: 1 },
  { id: 'm9', game: 'dice', text: 'Win 3 times on Dice', goal: 3, type: 'wins', reward: 'common', amount: 1 },
]

const WEEKLY_MISSION_POOL = [
  { id: 'w1', text: 'Wager $500 this week', goal: 500, type: 'wager', reward: 'rare', amount: 1 },
  { id: 'w2', text: 'Win 10 times on any game', goal: 10, type: 'wins', reward: 'rare', amount: 1 },
  { id: 'w3', text: 'Maintain a 7-day streak', goal: 7, type: 'streak', reward: 'epic', amount: 1 },
  { id: 'w4', text: 'Craft 2 workshop items', goal: 2, type: 'crafts', reward: 'rare', amount: 1 },
  { id: 'w5', text: 'Play at least 3 different games', goal: 3, type: 'games', reward: 'uncommon', amount: 2 },
  { id: 'w6', text: 'Win $100 total this week', goal: 100, type: 'winnings', reward: 'rare', amount: 1 },
  { id: 'w7', text: 'Place 50 bets this week', goal: 50, type: 'rounds', reward: 'uncommon', amount: 3 },
]

const DEFAULT_CRAFT_COOLDOWN_MS = 30 * 60 * 1000

const xpNeededForLevel = (level) => {
  if (level <= 1) return 0
  if (level === 2) return 100
  if (level === 3) return 200
  if (level === 4) return 350
  if (level === 5) return 550
  if (level === 6) return 800
  let current = 800
  for (let i = 7; i <= level; i++) {
    current = Math.min(50000, Math.round((current * 1.4) / 50) * 50)
  }
  return current
}

const getLevelFromXP = (totalXP = 0) => {
  const safeXP = Math.max(0, Math.floor(totalXP))
  let level = 1
  let spent = 0
  while (true) {
    const need = xpNeededForLevel(level + 1)
    if (need <= 0 || spent + need > safeXP) break
    spent += need
    level++
  }
  const nextLevelXP = xpNeededForLevel(level + 1)
  const currentLevelXP = safeXP - spent
  const progressPercent = nextLevelXP > 0 ? Math.max(0, Math.min(100, (currentLevelXP / nextLevelXP) * 100)) : 100
  return { level, currentLevelXP, nextLevelXP, progressPercent }
}

const getMondayKey = (date = new Date()) => {
  const d = new Date(date)
  const day = d.getDay()
  const diffToMonday = (day + 6) % 7
  d.setDate(d.getDate() - diffToMonday)
  return d.toISOString().slice(0, 10)
}

const streakRequirementForLevel = (level) => {
  if (level <= 10) return 5
  if (level <= 25) return 15
  if (level <= 50) return 40
  if (level <= 75) return 100
  return 250
}

const pickDailyMissions = () => {
  const pool = [...MISSION_POOL]
  const picked = []
  while (picked.length < 3 && pool.length) {
    const idx = Math.floor(Math.random() * pool.length)
    picked.push(pool.splice(idx, 1)[0])
  }
  return picked
}

const pickWeeklyMissions = () => {
  const pool = [...WEEKLY_MISSION_POOL]
  const picked = []
  while (picked.length < 5 && pool.length) {
    const idx = Math.floor(Math.random() * pool.length)
    picked.push(pool.splice(idx, 1)[0])
  }
  return picked
}

const initialState = {
  isLoggedIn: false,
  /** null | 'login' | 'signup' — not persisted */
  authModal: null,
  sandboxMode: false,
  player: {
    username: generatePlayerName(),
    email: 'player@nova.gg',
    memberSince: today(),
  },
  balance: 0,
  xp: 0,
  level: 1,
  streak: {
    currentDays: 0,
    lastCompletedDate: null,
    todayWagered: 0,
    freezeTokens: 2,
    weeklyFreezeRefillDate: null,
    history: [],
    milestonesClaimed: [],
  },
  inventory: { common: 0, uncommon: 0, rare: 0, epic: 0 },
  activeBoosts: [],
  craftCooldowns: {},
  notifications: [],
  dailyMissions: [],
  lastMissionDate: null,
  missionProgress: {},
  weeklyMissions: [],
  lastWeeklyDate: null,
  weeklyMissionProgress: {},
  weeklyChestClaimed: false,
  activeEvents: MOCK_EVENTS,
  xpMultiplier: 1,
  toasts: [],
  /** 0–1 master volume; use with soundMuted */
  soundVolume: 1,
  soundMuted: false,
  /** Welcome offer chosen at signup — at most one (demo) */
  welcomeBonuses: {
    selectedOffer: null,
  },
}

const useStore = create(
  persist(
    (set) => ({
      ...initialState,

      _realState: null,

      setAuthModal: (mode) => set({ authModal: mode }),

      login: () => set({ isLoggedIn: true, authModal: null }),

      activateWelcomeBonuses: (offer) =>
        set({
          welcomeBonuses: {
            selectedOffer:
              offer === 'match100' || offer === 'fiveForTwenty' ? offer : null,
          },
        }),
      addToast: (message, type = 'info') =>
        set((s) => {
          const toast = {
            id: Date.now() + Math.random(),
            message,
            type,
            createdAt: new Date().toISOString(),
          }
          return { toasts: [toast, ...s.toasts].slice(0, 3) }
        }),

      removeToast: (id) =>
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      logout: () => set({ isLoggedIn: false }),

      addFunds: (amount) =>
        set((s) => ({ balance: Math.round((s.balance + amount) * 100) / 100 })),

      /** Withdraw / cash out (demo: deducts playable balance) */
      cashOut: (amount) => {
        const n = Number(amount)
        if (!Number.isFinite(n) || n < 1) return false
        const s = useStore.getState()
        const bal = s.balance || 0
        const next = Math.round((bal - n) * 100) / 100
        if (next < 0) return false
        set({ balance: next })
        return true
      },

      /** Tillfälligt: sätt saldo direkt (ta bort när riktig deposit finns) */
      setBalance: (amount) => {
        const n = Number(amount)
        if (!Number.isFinite(n) || n < 0) return
        set({ balance: Math.round(n * 100) / 100 })
      },

      getLevelFromXP,

      getXPMultiplier: () => {
        const boosts = useStore.getState().activeBoosts || []
        const baseMult = useStore.getState().xpMultiplier || 1
        const now = Date.now()
        let mult = baseMult
        boosts.forEach((b) => {
          if (b.expiresAt && new Date(b.expiresAt).getTime() < now) return
          if (b.type === 'xp_boost') mult *= 1.5
          if (b.type === 'double_xp_day' || b.type === 'xp_double') mult *= 2
          if (b.type === 'happy_hour') mult *= 2
        })
        return mult
      },

      setActiveEvents: (events) =>
        set(() => {
          const list = Array.isArray(events) ? events : []
          const hasHappyHour = list.some((e) => e.active && e.effect === 'xp_double')
          return { activeEvents: list, xpMultiplier: hasHappyHour ? 2 : 1 }
        }),

      addXP: (amount) =>
        set((s) => {
          const add = Math.max(0, Math.floor(Number(amount) || 0))
          if (!add) return {}
          const totalXP = (s.xp || 0) + add
          const prevLevel = s.level || 1
          const next = getLevelFromXP(totalXP)
          const notifications = [...s.notifications]
          if (next.level > prevLevel) {
            notifications.unshift({
              id: Date.now(),
              type: 'level_up',
              message: `Level up! You're now Level ${next.level} 🎉`,
              level: next.level,
              read: false,
              createdAt: new Date().toISOString(),
            })
          }
          return {
            xp: totalXP,
            level: next.level,
            notifications: notifications.slice(0, 20),
            toasts:
              next.level > prevLevel
                ? [
                    {
                      id: Date.now() + Math.random(),
                      message: `Level up! You're now Level ${next.level} 🎉`,
                      type: 'success',
                      createdAt: new Date().toISOString(),
                    },
                    ...s.toasts,
                  ].slice(0, 3)
                : s.toasts,
          }
        }),

      incrementTodayWager: (amount) =>
        set((s) => {
          const add = Number(amount) || 0
          if (add <= 0) return {}
          return {
            streak: {
              ...s.streak,
              todayWagered: Math.round((s.streak.todayWagered + add) * 100) / 100,
            },
          }
        }),

      addComponent: (type, amount) =>
        set((s) => {
          if (!['common', 'uncommon', 'rare', 'epic'].includes(type)) return {}
          const add = Math.max(0, Number(amount) || 0)
          if (!add) return {}
          const nextInventory = {
            ...s.inventory,
            [type]: (s.inventory[type] || 0) + add,
          }
          const notif = {
            id: Date.now(),
            type: 'component_drop',
            message: `You earned ${add}× ${type.charAt(0).toUpperCase() + type.slice(1)}!`,
            componentType: type,
            amount: add,
            read: false,
            createdAt: new Date().toISOString(),
          }
          return {
            inventory: nextInventory,
            notifications: [notif, ...s.notifications].slice(0, 20),
            toasts: [
              {
                id: Date.now() + Math.random(),
                message: notif.message,
                type: 'success',
                createdAt: new Date().toISOString(),
              },
              ...s.toasts,
            ].slice(0, 3),
          }
        }),

      addNotification: (notification) =>
        set((s) => ({
          notifications: [
            {
              id: Date.now(),
              ...notification,
              read: false,
              createdAt: new Date().toISOString(),
            },
            ...s.notifications,
          ].slice(0, 20),
        })),

      markNotificationsRead: () =>
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        })),

      useFreeze: () =>
        set((s) => {
          if ((s.streak.freezeTokens || 0) <= 0) return {}
          return { streak: { ...s.streak, freezeTokens: s.streak.freezeTokens - 1 } }
        }),

      claimDailyChest: () =>
        set((s) => {
          const inv = { ...s.inventory, common: s.inventory.common + 1 }
          let rewardText = '1× Common'
          if (Math.random() < 0.3) inv.uncommon += 1
          if (inv.uncommon > s.inventory.uncommon) rewardText += ', 1× Uncommon'
          const progress = { ...s.missionProgress }
          ;(s.dailyMissions || []).forEach((m) => {
            const key = m.id
            const current = progress[key] || { progress: 0, completed: false }
            progress[key] = { ...current, claimedToday: true }
          })
          const notifications = [
            {
              id: Date.now(),
              type: 'mission_complete',
              message: `Daily chest claimed! ${rewardText}`,
              read: false,
              createdAt: new Date().toISOString(),
            },
            ...s.notifications,
          ].slice(0, 20)
          return {
            inventory: inv,
            missionProgress: progress,
            notifications,
            toasts: [
              {
                id: Date.now() + Math.random(),
                message: `Daily chest claimed! ${rewardText}`,
                type: 'success',
                createdAt: new Date().toISOString(),
              },
              ...s.toasts,
            ].slice(0, 3),
          }
        }),

      claimWeeklyChest: () =>
        set((s) => {
          const inv = { ...s.inventory, rare: s.inventory.rare + 1 }
          if (Math.random() < 0.2) inv.epic += 1
          return { inventory: inv, weeklyChestClaimed: true }
        }),

      craftRecipe: (recipeId) => {
        const s = useStore.getState()
        const recipe = RECIPES.find((r) => r.id === recipeId)
        if (!recipe) {
          useStore.getState().addToast('Cannot craft: Recipe not found', 'error')
          return { success: false, reason: 'recipe_not_found' }
        }
        if ((s.level || 1) < recipe.requiredLevel) {
          useStore.getState().addToast(`Cannot craft: Unlock at level ${recipe.requiredLevel}`, 'error')
          return { success: false, reason: 'level_too_low' }
        }
        const now = Date.now()
        const cooldownUntil = s.craftCooldowns?.[recipeId]
        if (cooldownUntil && cooldownUntil > now) {
          useStore.getState().addToast('Cannot craft: Cooldown active', 'error')
          return { success: false, reason: 'cooldown_active' }
        }
        const hasSameBoost = (s.activeBoosts || []).some(
          (b) => b.type === recipe.boostType && (!b.expiresAt || new Date(b.expiresAt).getTime() > now)
        )
        if (hasSameBoost) {
          useStore.getState().addToast('Cannot craft: Similar boost already active', 'error')
          return { success: false, reason: 'boost_already_active' }
        }
        for (const ingredient of recipe.ingredients) {
          if ((s.inventory[ingredient.type] || 0) < ingredient.amount) {
            useStore.getState().addToast('Cannot craft: Missing components', 'error')
            return { success: false, reason: 'missing_components' }
          }
        }

        set((state) => {
          const nextInventory = { ...state.inventory }
          for (const ingredient of recipe.ingredients) {
            nextInventory[ingredient.type] = (nextInventory[ingredient.type] || 0) - ingredient.amount
          }
          let expiresAt = null
          if (recipe.duration === 'until_midnight') {
            const midnight = new Date()
            midnight.setHours(24, 0, 0, 0)
            expiresAt = midnight.toISOString()
          } else if (typeof recipe.duration === 'number' && recipe.duration > 0) {
            expiresAt = new Date(now + recipe.duration).toISOString()
          }
          const cooldowns = {
            ...state.craftCooldowns,
            [recipeId]: now + DEFAULT_CRAFT_COOLDOWN_MS,
          }
          return {
            inventory: nextInventory,
            craftCooldowns: cooldowns,
            notifications: [
              {
                id: Date.now(),
                type: 'craft_success',
                message: `${recipe.name} crafted and activated!`,
                read: false,
                createdAt: new Date().toISOString(),
              },
              ...state.notifications,
            ].slice(0, 20),
            toasts: [
              {
                id: Date.now() + Math.random(),
                message: `${recipe.name} crafted and activated!`,
                type: 'success',
                createdAt: new Date().toISOString(),
              },
              ...state.toasts,
            ].slice(0, 3),
            activeBoosts: [
              {
                id: `${recipeId}_${now}`,
                recipeId,
                name: recipe.name,
                desc: recipe.desc,
                type: recipe.boostType,
                startedAt: new Date(now).toISOString(),
                expiresAt,
                roundsLeft: typeof recipe.roundsLeft === 'number' ? recipe.roundsLeft : null,
              },
              ...state.activeBoosts,
            ],
          }
        })
        return { success: true, reason: 'ok' }
      },

      applyWinBoosts: (basePayout) => {
        const s = useStore.getState()
        const now = Date.now()
        let payout = basePayout
        const keep = []

        ;(s.activeBoosts || []).forEach((b) => {
          if (b.expiresAt && new Date(b.expiresAt).getTime() <= now) return
          if (b.type === 'cash_boost') {
            payout *= 1.1
            const nextRounds = (b.roundsLeft ?? 0) - 1
            if (nextRounds > 0) keep.push({ ...b, roundsLeft: nextRounds })
            return
          }
          if (b.type === 'hot_streak') {
            payout *= 1.2
            keep.push(b)
            return
          }
          if (b.type === 'multiplier_surge') {
            payout *= 1.5
            return
          }
          keep.push(b)
        })

        set({ activeBoosts: keep })
        return Math.round(payout * 100) / 100
      },

      applyLossBoosts: (betAmount) => {
        const s = useStore.getState()
        const now = Date.now()
        let refund = 0
        const keep = []

        ;(s.activeBoosts || []).forEach((b) => {
          if (b.expiresAt && new Date(b.expiresAt).getTime() <= now) return
          if (b.type === 'reload_shield') {
            refund += betAmount * 0.5
            return
          }
          keep.push(b)
        })

        set({ activeBoosts: keep })
        return Math.round(refund * 100) / 100
      },

      updateMissionProgress: (gameId, eventType, amount = 1) =>
        set((s) => {
          const progress = { ...s.missionProgress }
          const missions = s.dailyMissions || []
          const add = Number(amount) || 0
          if (!add) return {}

          missions.forEach((mission) => {
            const gameMatch = mission.game === 'any' || mission.game === gameId
            const typeMatch = mission.type === eventType
            if (!gameMatch || !typeMatch) return
            const key = mission.id
            const current = progress[key] || { progress: 0, completed: false, claimedToday: false }
            const nextValue = Math.min(mission.goal, (current.progress || 0) + add)
            progress[key] = {
              ...current,
              progress: nextValue,
              completed: nextValue >= mission.goal,
            }
          })

          return { missionProgress: progress }
        }),

      initializeDailyState: () =>
        set((s) => {
          const now = new Date()
          const todayKey = now.toISOString().slice(0, 10)
          const yesterdayKey = new Date(now.getTime() - DAY_MS).toISOString().slice(0, 10)
          const mondayKey = getMondayKey(now)
          let nextState = {}

          if (s.lastMissionDate !== todayKey) {
            nextState.dailyMissions = pickDailyMissions()
            nextState.lastMissionDate = todayKey
            nextState.missionProgress = {}
          }

          if (s.lastWeeklyDate !== mondayKey) {
            nextState.weeklyMissions = pickWeeklyMissions()
            nextState.lastWeeklyDate = mondayKey
            nextState.weeklyMissionProgress = {}
            nextState.weeklyChestClaimed = false
          }

          if (s.streak.weeklyFreezeRefillDate !== mondayKey) {
            nextState.streak = {
              ...s.streak,
              ...(nextState.streak || {}),
              freezeTokens: 2,
              weeklyFreezeRefillDate: mondayKey,
            }
          }

          if (s.lastMissionDate && s.lastMissionDate !== todayKey) {
            const required = streakRequirementForLevel(s.level || 1)
            const completed = (s.streak.todayWagered || 0) >= required
            let currentDays = s.streak.currentDays || 0
            let lastCompletedDate = s.streak.lastCompletedDate
            if (completed && s.streak.lastCompletedDate !== yesterdayKey) {
              currentDays += 1
              lastCompletedDate = yesterdayKey
              const rewards = {
                1: 'Common component',
                7: 'Uncommon component',
                14: 'Rare component',
                30: 'Epic component',
              }
              if (rewards[currentDays]) {
                nextState.notifications = [
                  {
                    id: Date.now(),
                    type: 'streak_milestone',
                    message: `Day ${currentDays}! ${rewards[currentDays]} added.`,
                    read: false,
                    createdAt: new Date().toISOString(),
                  },
                  ...((nextState.notifications || s.notifications) || []),
                ].slice(0, 20)
                nextState.toasts = [
                  {
                    id: Date.now() + Math.random(),
                    message: `Day ${currentDays}! ${rewards[currentDays]} added.`,
                    type: 'success',
                    createdAt: new Date().toISOString(),
                  },
                  ...((nextState.toasts || s.toasts) || []),
                ].slice(0, 3)
              }
            } else if (!completed) {
              if (currentDays > 0) {
                nextState.notifications = [
                  {
                    id: Date.now(),
                    type: 'streak_broken',
                    message: 'Streak broken. Start a new one!',
                    read: false,
                    createdAt: new Date().toISOString(),
                  },
                  ...(s.notifications || []),
                ].slice(0, 20)
                nextState.toasts = [
                  {
                    id: Date.now() + Math.random(),
                    message: 'Streak broken. Start a new one!',
                    type: 'error',
                    createdAt: new Date().toISOString(),
                  },
                  ...(s.toasts || []),
                ].slice(0, 3)
              }
              currentDays = 0
            }

            const history = [
              {
                date: yesterdayKey,
                wagered: s.streak.todayWagered || 0,
                required,
                completed,
                freezeUsed: false,
              },
              ...(s.streak.history || []),
            ].slice(0, 30)

            nextState.streak = {
              ...s.streak,
              ...(nextState.streak || {}),
              currentDays,
              lastCompletedDate,
              todayWagered: 0,
              history,
            }
          }

          return nextState
        }),

      toggleSandbox: () =>
        set((s) => {
          if (!s.sandboxMode) {
            return {
              sandboxMode: true,
              _realState: {
                level: s.level,
                balance: s.balance,
                inventory: { ...s.inventory },
                streak: { ...s.streak },
              },
              level: 50,
              balance: 10000,
              inventory: { common: 10, uncommon: 10, rare: 10, epic: 10 },
              streak: { ...s.streak, currentDays: 30 },
            }
          } else {
            const real = s._realState || {}
            return {
              sandboxMode: false,
              _realState: null,
              level: real.level ?? s.level,
              balance: real.balance ?? s.balance,
              inventory: real.inventory ?? s.inventory,
              streak: real.streak ?? s.streak,
            }
          }
        }),

      updatePlayer: (updates) =>
        set((s) => ({ player: { ...s.player, ...updates } })),

      setSoundVolume: (v) =>
        set(() => {
          const n = typeof v === 'number' ? v : parseFloat(v)
          if (!Number.isFinite(n)) return {}
          return { soundVolume: Math.max(0, Math.min(1, n)) }
        }),

      setSoundMuted: (muted) => set({ soundMuted: !!muted }),

      toggleSoundMuted: () => set((s) => ({ soundMuted: !s.soundMuted })),
    }),
    {
      name: 'nova-gg-storage',
      partialize: (state) => {
        const rest = { ...state }
        delete rest.sandboxMode
        delete rest._realState
        delete rest.xpMultiplier
        delete rest.toasts
        delete rest.authModal
        return rest
      },
    }
  )
)

export default useStore
