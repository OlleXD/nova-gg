import { Lock, Star, Award, Crown, Diamond, Gem, Gift, Percent, Zap, Headphones } from 'lucide-react'

const totalWagered = 48320
const VIP_THRESHOLD = 10000

const tiers = [
  { name: 'Bronze', icon: Award, req: '$1,000', color: '#cd7f32' },
  { name: 'Silver', icon: Crown, req: '$5,000', color: '#c0c0c0' },
  { name: 'Gold', icon: Star, req: '$10,000', color: '#ffd700' },
  { name: 'Diamond', icon: Gem, req: '$50,000', color: '#b9f2ff' },
]

const rewards = [
  { icon: Gift, name: 'Weekly Cashback', desc: 'Up to 15% weekly cashback on losses' },
  { icon: Percent, name: 'Bonus Boosts', desc: 'Enhanced deposit bonuses up to 200%' },
  { icon: Zap, name: 'Level-Up Rewards', desc: 'Exclusive rewards at every tier milestone' },
  { icon: Headphones, name: 'Priority Support', desc: 'Dedicated VIP support agent 24/7' },
]

const vipStats = [
  { label: 'Current Tier', val: 'Gold' },
  { label: 'Total Wagered', val: `$${totalWagered.toLocaleString()}` },
  { label: 'Cashback Earned', val: '$2,450' },
  { label: 'Next Tier', val: 'Diamond ($50,000)' },
  { label: 'Tier Progress', val: `${((totalWagered / 50000) * 100).toFixed(1)}%` },
]

export default function Vip() {
  const unlocked = totalWagered >= VIP_THRESHOLD
  const lockPct = Math.min((totalWagered / VIP_THRESHOLD) * 100, 100)

  if (!unlocked) {
    return (
      <div style={{ padding: '24px 0' }}>
        <div className="vip-locked">
          <div className="vip-lock-icon"><Lock size={40} /></div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 8 }}>VIP Club Locked</h2>
          <p style={{ color: 'var(--muted2)', marginBottom: 20 }}>
            Wager at least ${VIP_THRESHOLD.toLocaleString()} to unlock VIP benefits
          </p>
          <div className="vip-lock-progress">
            <div className="vip-lock-bar">
              <div className="vip-lock-fill" style={{ width: `${lockPct}%` }} />
            </div>
            <div className="vip-lock-text">
              ${totalWagered.toLocaleString()} / ${VIP_THRESHOLD.toLocaleString()} wagered
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: '24px 0' }}>

      <div className="vip-hero">
        <div className="vip-hero-badge"><Star size={28} /></div>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 700, margin: '12px 0 4px' }}>Welcome to VIP</h1>
        <div className="vip-hero-sub">Gold Tier Member</div>
      </div>

      <div className="vip-tiers">
        {tiers.map(t => {
          const Icon = t.icon
          const active = t.name === 'Gold'
          return (
            <div key={t.name} className={`vip-tier ${active ? 'active' : ''}`}>
              <div className="vip-tier-icon" style={{ color: t.color }}><Icon size={22} /></div>
              <div className="vip-tier-name">{t.name}</div>
              <div className="vip-tier-req">{t.req}</div>
              {active && <div className="vip-tier-check">✓</div>}
            </div>
          )
        })}
      </div>

      <div className="vip-grid">
        <div className="vip-card">
          <div className="vip-card-title">VIP Rewards</div>
          <div className="vip-rewards">
            {rewards.map((r, i) => {
              const Icon = r.icon
              return (
                <div key={i} className="vip-reward">
                  <div className="vip-reward-icon"><Icon size={18} /></div>
                  <div className="vip-reward-info">
                    <div className="vip-reward-name">{r.name}</div>
                    <div className="vip-reward-desc">{r.desc}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="vip-card">
          <div className="vip-card-title">VIP Statistics</div>
          <div className="vip-stat-list">
            {vipStats.map((s, i) => (
              <div key={i} className="vip-stat-row">
                <span className="vip-stat-label">{s.label}</span>
                <span className="vip-stat-val">{s.val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
