import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react'

const ToastContext = createContext(null)

const STYLES = {
  success: { icon: CheckCircle2, tone: 'text-teal-500' },
  info: { icon: Info, tone: 'text-gold-500' },
  error: { icon: AlertTriangle, tone: 'text-danger-500' },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const idRef = useRef(0)

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const notify = useCallback(
    (message, type = 'success', title) => {
      const id = ++idRef.current
      setToasts((list) => [...list.slice(-2), { id, message, type, title }])
      setTimeout(() => dismiss(id), 4200)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:right-6 sm:left-auto sm:items-end"
      >
        {toasts.map((t) => {
          const { icon: Icon, tone } = STYLES[t.type] ?? STYLES.info
          return (
            <div
              key={t.id}
              role="status"
              className="animate-toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-card)] bg-navy-900 px-4 py-3.5 text-ivory-50 shadow-lift"
            >
              <Icon className={`mt-0.5 size-5 shrink-0 ${tone}`} aria-hidden />
              <div className="min-w-0 flex-1 text-sm leading-6">
                {t.title && <p className="font-semibold">{t.title}</p>}
                <p className="text-ivory-200">{t.message}</p>
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="rounded p-0.5 text-ivory-300 hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
