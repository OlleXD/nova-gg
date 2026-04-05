import { useEffect } from 'react'
import useStore from '../../store/useStore'

export default function ToastContainer() {
  const toasts = useStore((s) => s.toasts)
  const removeToast = useStore((s) => s.removeToast)

  useEffect(() => {
    if (!toasts.length) return
    const ids = toasts.map((t) =>
      setTimeout(() => {
        removeToast(t.id)
      }, 3000)
    )
    return () => ids.forEach(clearTimeout)
  }, [toasts, removeToast])

  return (
    <div className="toast-wrap" aria-live="polite">
      {toasts.slice(0, 3).map((t) => (
        <div key={t.id} className={`toast-item ${t.type || 'info'}`}>
          {t.message}
        </div>
      ))}
    </div>
  )
}

