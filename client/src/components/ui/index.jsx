// Small shared building blocks. Larger components live in their own files.
import { useState } from 'react'
import { Heart, Star } from 'lucide-react'
import { useSaved } from '../../context/SavedContext'

export function Badge({ tone = 'neutral', children, className = '' }) {
  const tones = {
    neutral: 'bg-ivory-100 text-graphite',
    gold: 'bg-gold-100 text-gold-700',
    teal: 'bg-teal-50 text-teal-700',
    danger: 'bg-danger-50 text-danger-500',
    warning: 'bg-warning-50 text-warning-500',
    dark: 'bg-navy-900/80 text-ivory-50 backdrop-blur-sm',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${tones[tone]} ${className}`}>
      {children}
    </span>
  )
}

export function Rating({ value, count, tone = 'dark', className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 text-sm ${tone === 'light' ? 'text-ivory-50' : 'text-navy-900'} ${className}`}>
      <Star className="size-3.5 fill-gold-500 text-gold-500" aria-hidden />
      <span className="font-semibold">{value == null ? 'New' : value.toFixed(1)}</span>
      {count != null && value != null && <span className={tone === 'light' ? 'text-ivory-200' : 'text-mist'}>({count})</span>}
      {value != null && <span className="sr-only">out of 5</span>}
    </span>
  )
}

/** Heart toggle for saving a destination or package (traveller accounts). */
export function SaveButton({ type, id, label, className = '' }) {
  const { isSaved, toggle } = useSaved()
  const [busy, setBusy] = useState(false)
  const active = isSaved(type, id)
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Remove ${label} from saved` : `Save ${label}`}
      disabled={busy}
      onClick={async (e) => {
        e.preventDefault()
        e.stopPropagation()
        setBusy(true)
        await toggle(type, id, label)
        setBusy(false)
      }}
      className={`grid size-10 place-items-center rounded-full bg-white/90 text-navy-900 shadow-soft backdrop-blur transition-colors hover:bg-white disabled:opacity-70 ${className}`}
    >
      <Heart className={`size-[18px] transition-colors ${active ? 'fill-gold-500 text-gold-600' : ''}`} />
    </button>
  )
}

export function Skeleton({ className = '' }) {
  return <div className={`skeleton rounded-[var(--radius-card)] ${className}`} aria-hidden />
}

export function EmptyState({ icon: Icon, title, body, action }) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-ivory-300 bg-white/60 px-6 py-16 text-center">
      {Icon && (
        <div className="mb-4 grid size-12 place-items-center rounded-full bg-ivory-100 text-graphite">
          <Icon className="size-5" aria-hidden />
        </div>
      )}
      <h3 className="text-lg font-semibold">{title}</h3>
      {body && <p className="text-body mt-1.5 max-w-sm">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function SectionHeader({ eyebrow, title, body, action, tone = 'dark', className = '' }) {
  const light = tone === 'light'
  return (
    <div className={`flex flex-col gap-5 md:flex-row md:items-end md:justify-between ${className}`}>
      <div className="max-w-2xl">
        {eyebrow && <p className={`mb-3 text-sm font-medium ${light ? 'text-gold-300' : 'text-gold-700'}`}>{eyebrow}</p>}
        <h2 className={`text-[clamp(1.9rem,3.4vw,2.75rem)] leading-[1.08] font-semibold ${light ? 'text-ivory-50' : ''}`}>{title}</h2>
        {body && <p className={`mt-4 max-w-xl text-[17px] leading-7 ${light ? 'text-ivory-200' : 'text-graphite'}`}>{body}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export function Field({ label, error, hint, id, children }) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="field-label">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger-500">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-sm text-mist">{hint}</p>
      )}
    </div>
  )
}

export function DemoNote({ children, className = '' }) {
  return <p className={`text-xs leading-5 text-mist ${className}`}>{children}</p>
}
