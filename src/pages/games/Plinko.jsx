import { Triangle } from 'lucide-react'

export default function Plinko() {
  return (
    <div style={{ padding: '24px 0' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', gap: 12 }}>
        <Triangle size={48} color="var(--green)" strokeWidth={1.5} />
        <h1 style={{ fontSize: '1.6rem', fontWeight: 700 }}>Plinko</h1>
        <p style={{ color: 'var(--muted2)', fontSize: '0.95rem' }}>Coming soon</p>
      </div>
    </div>
  )
}
