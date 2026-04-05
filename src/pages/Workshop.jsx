import { useMemo, useState, useEffect } from 'react'
import { Lock, Gem, Sparkles, Layers, Star, Crown, Zap } from 'lucide-react'
import useStore from '../store/useStore'
import { RECIPES } from '../constants/recipes'

const RARITIES = ['common', 'uncommon', 'rare', 'epic']

const rarityColorClass = {
  common: 'wk-rarity-common',
  uncommon: 'wk-rarity-uncommon',
  rare: 'wk-rarity-rare',
  epic: 'wk-rarity-epic',
}

const rarityIcon = {
  common: Layers,
  uncommon: Gem,
  rare: Star,
  epic: Crown,
}

const fmtDuration = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

const title = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export default function Workshop() {
  const level = useStore((s) => s.level)
  const inventory = useStore((s) => s.inventory)
  const activeBoosts = useStore((s) => s.activeBoosts)
  const craftCooldowns = useStore((s) => s.craftCooldowns)
  const craftRecipe = useStore((s) => s.craftRecipe)
  const [activeFilter, setActiveFilter] = useState(null)
  const [nowTs, setNowTs] = useState(() => new Date().getTime())

  useEffect(() => {
    const id = setInterval(() => setNowTs(new Date().getTime()), 1000)
    return () => clearInterval(id)
  }, [])

  const filteredRecipes = useMemo(() => {
    if (!activeFilter) return RECIPES
    return RECIPES.filter((r) => r.ingredients.some((i) => i.type === activeFilter))
  }, [activeFilter])

  const activeByRecipe = useMemo(() => {
    const map = {}
    activeBoosts.forEach((boost) => {
      map[boost.recipeId] = boost
    })
    return map
  }, [activeBoosts])

  const recipeById = useMemo(() => {
    const map = {}
    RECIPES.forEach((r) => {
      map[r.id] = r
    })
    return map
  }, [])

  const getCardToneClass = (requiredLevel) => {
    if (requiredLevel >= 51) return 'wk-tone-amber'
    if (requiredLevel >= 26) return 'wk-tone-purple'
    if (requiredLevel >= 11) return 'wk-tone-blue'
    return 'wk-tone-green'
  }

  const getCardState = (recipe) => {
    const active = activeByRecipe[recipe.id]
    if (active) {
      if (active.roundsLeft != null && active.roundsLeft > 0) {
        return { type: 'active', label: `Active - ${active.roundsLeft} rounds left` }
      }
      if (active.expiresAt) {
        const left = new Date(active.expiresAt).getTime() - nowTs
        if (left > 0) return { type: 'active', label: `Active - ${fmtDuration(left)}` }
      }
      return { type: 'active', label: 'Active' }
    }

    const cooldown = craftCooldowns[recipe.id]
    if (cooldown && cooldown > nowTs) {
      return { type: 'cooldown', label: `Ready in ${fmtDuration(cooldown - nowTs)}` }
    }

    if (level < recipe.requiredLevel) {
      return { type: 'locked', label: `Unlock at level ${recipe.requiredLevel}` }
    }

    let missing = null
    for (const ing of recipe.ingredients) {
      const have = inventory[ing.type] || 0
      if (have < ing.amount) {
        missing = { type: ing.type, amount: ing.amount - have }
        break
      }
    }
    if (missing) {
      return { type: 'missing', label: `Need ${missing.amount} more ${title(missing.type)}` }
    }

    return { type: 'ready', label: 'Craft now' }
  }

  const onCraft = (recipe) => {
    craftRecipe(recipe.id)
  }

  return (
    <div className="workshop-page">
      <div className="wk-hero">
        <div className="wk-hero-chip">Workshop</div>
        <h1 className="wk-hero-title">Choose a recipe card and craft</h1>
      </div>

      {activeBoosts.length > 0 && (
        <div className="wk-active-panel" role="region" aria-label="Active boosts">
          <div className="wk-active-list">
            {activeBoosts.map((boost) => {
              const recipe = recipeById[boost.recipeId]
              const exp = boost.expiresAt ? new Date(boost.expiresAt).getTime() - nowTs : null
              const ttl =
                boost.roundsLeft != null && boost.roundsLeft > 0
                  ? `${boost.roundsLeft} rounds left`
                  : exp != null && exp > 0
                    ? fmtDuration(exp)
                    : 'Running'
              let ringPct = 100
              if (exp != null && exp > 0 && recipe?.duration && typeof recipe.duration === 'number') {
                ringPct = Math.max(0, Math.min(100, (exp / recipe.duration) * 100))
              } else if (
                boost.roundsLeft != null &&
                boost.roundsLeft >= 0 &&
                recipe?.roundsLeft &&
                recipe.roundsLeft > 0
              ) {
                ringPct = Math.max(0, Math.min(100, (boost.roundsLeft / recipe.roundsLeft) * 100))
              }
              return (
                <div key={boost.id} className="wk-active-row">
                  <span className="wk-pulse" />
                  <span className="si-chip">Active</span>
                  <span className="wk-count-ring" style={{ '--pct': ringPct }} />
                  <Zap size={13} className="wk-active-zap" />
                  <span className="wk-active-name">{boost.name || boost.type}</span>
                  <span className="wk-active-desc">{boost.desc || boost.type}</span>
                  <span className="wk-active-time">{ttl}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="wk-section-head">
        <div className="wk-section-title">Your inventory</div>
        <div className="wk-section-sub">Tap a card to filter recipe cards</div>
      </div>

      <div className="wk-inv-grid">
        {RARITIES.map((rarity) => (
          <button
            type="button"
            key={rarity}
            className={`wk-inv-slot ${rarityColorClass[rarity]}${activeFilter === rarity ? ' on' : ''}`}
            onClick={() => setActiveFilter((f) => (f === rarity ? null : rarity))}
          >
            <div className="wk-inv-top">
              <span className="wk-inv-pill">{activeFilter === rarity ? 'Filtered' : 'Component'}</span>
            </div>
            {(() => {
              const Icon = rarityIcon[rarity]
              return (
                <div className="wk-inv-main-icon">
                  <Icon size={32} />
                </div>
              )
            })()}
            <div className="wk-inv-name">{title(rarity)}</div>
            <div className="wk-inv-count-row">
              <span className="wk-inv-count">{inventory[rarity] || 0}</span>
              <span className="wk-inv-count-label">in stock</span>
            </div>
          </button>
        ))}
      </div>

      <div className="wk-recipes-grid">
        {filteredRecipes.map((recipe) => {
          const state = getCardState(recipe)
          return (
            <div key={recipe.id} className={`wk-card ${getCardToneClass(recipe.requiredLevel)}${state.type === 'locked' ? ' wk-card-locked' : ''}`}>
              <div className="wk-card-top">
                <div className="wk-title-wrap">
                  <div className="gc-name">{recipe.name}</div>
                </div>
                <span className={level >= recipe.requiredLevel ? 'si-chip' : 'si-num'}>
                  Lv {recipe.requiredLevel}
                </span>
              </div>

              <p className="gc-sub wk-desc">{recipe.desc}</p>

              <div className="wk-ingredients">
                {recipe.ingredients.map((ing) => (
                  <span key={`${recipe.id}_${ing.type}`} className={`wk-ing-chip ${rarityColorClass[ing.type]}`}>
                    <Sparkles size={11} /> {ing.amount}x {title(ing.type)}
                  </span>
                ))}
              </div>

              {state.type === 'ready' && (
                <button type="button" className="wk-craft-btn wk-craft-btn--primary" onClick={() => onCraft(recipe)}>
                  <Zap size={14} strokeWidth={2.5} />
                  {state.label}
                </button>
              )}
              {state.type !== 'ready' && (
                <button type="button" className={`wk-craft-btn wk-craft-btn--dim wk-state-${state.type}`} disabled>
                  {state.type === 'locked' && <Lock size={13} />}
                  {state.label}
                </button>
              )}
              {state.type === 'locked' && (
                <div className="wk-locked-overlay">
                  <Lock size={24} />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
