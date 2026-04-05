import { useLocation } from 'react-router-dom'

const titles = {
  '/pvp/raffle': 'Raffle',
  '/pvp/case-battle': 'Case battle',
  '/pvp/ssb': 'Stone scissors bag',
}

export default function PvpPlaceholder() {
  const { pathname } = useLocation()
  const title = titles[pathname] ?? 'PVP'

  return (
    <div className="lobby-page" style={{ maxWidth: 560, margin: '0 auto', padding: '48px 24px' }}>
      <h1 className="lobby-banner-title" style={{ marginBottom: 12 }}>
        {title}
      </h1>
      <p style={{ color: 'var(--muted2)' }}>Coming soon.</p>
    </div>
  )
}
