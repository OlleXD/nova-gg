import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Gamepad2,
  ChevronDown,
  Rocket,
  Bomb,
  Dices,
  CircleDot,
  ArrowUpCircle,
  CreditCard,
  Swords,
  Ticket,
  Package,
  Crown,
} from 'lucide-react'

const casinoSections = [
  {
    id: 'originals',
    label: 'Originals',
    icon: Gamepad2,
    subs: [
      { label: 'Crash', path: '/game/crash', icon: Rocket, chip: 'Live' },
      { label: 'Mines', path: '/game/mines', icon: Bomb },
      { label: 'Dice', path: '/game/dice', icon: Dices },
      { label: 'Blackjack', path: '/game/blackjack', icon: CreditCard },
      { label: 'Roulette', path: '/game/roulette', icon: CircleDot, chip: 'Live' },
      { label: 'Upgrader', path: '/game/upgrader', icon: ArrowUpCircle },
      { label: 'Baccarat', path: '/game/baccarat', icon: CreditCard, chip: 'New' },
    ],
  },
  {
    id: 'pvp',
    label: 'PVP',
    icon: Swords,
    subs: [
      { label: 'Raffle', path: '/pvp/raffle', icon: Ticket },
      { label: 'Case battle', path: '/pvp/case-battle', icon: Package },
    ],
  },
  {
    id: 'fun',
    label: 'Fun',
    icon: Crown,
    subs: [
      { label: "Prince's Gamble", path: '/fun/princes-gamble', icon: Crown, chip: 'New' },
    ],
  },
]

export default function Sidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState({
    originals: true,
    pvp: true,
    fun: true,
  })

  const toggle = (id) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }))

  const isActive = (path) => {
    if (!path) return false
    return location.pathname === path
  }

  return (
    <aside className="sidebar">
      <div className="slbl">Casino</div>

      {casinoSections.map((section) => {
        const Icon = section.icon
        const expanded = open[section.id]
        const sectionActive = section.subs.some((s) => isActive(s.path))

        return (
          <div key={section.id}>
            <button
              className={`si${sectionActive ? ' on' : ''}`}
              onClick={() => toggle(section.id)}
            >
              <span className="si-ico">
                <Icon size={18} />
              </span>
              <span className="si-name">{section.label}</span>
              {section.chip && <span className="si-chip">{section.chip}</span>}
              {section.num && <span className="si-num">{section.num}</span>}
              <ChevronDown
                size={14}
                className="si-arrow"
                style={{
                  transform: expanded ? 'rotate(180deg)' : 'rotate(0)',
                  transition: 'transform .2s',
                }}
              />
            </button>

            {expanded && (
              <div className={`sub-menu${expanded ? ' open' : ''}`}>
                {section.subs.map((sub) => {
                  const SubIcon = sub.icon
                  return (
                    <button
                      key={sub.label}
                      className={`sub-item${isActive(sub.path) ? ' on' : ''}`}
                      onClick={() => sub.path && navigate(sub.path)}
                      title={sub.title}
                      type="button"
                    >
                      <SubIcon size={15} />
                      <span className="sub-item-txt">{sub.label}</span>
                      {sub.chip && <span className="sub-item-chip">{sub.chip}</span>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </aside>
  )
}
