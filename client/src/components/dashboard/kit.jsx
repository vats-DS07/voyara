// Building blocks shared by the traveller, partner and admin dashboards.
import { Link } from 'react-router-dom'
import { AlertTriangle, ChevronLeft, Inbox, Loader2, RefreshCw, Star } from 'lucide-react'
import Button from '../ui/Button'

export function PageTitle({ title, body, back, actions, children }) {
  return (
    <div className="mb-8">
      {back && (
        <Link to={back.to} className="mb-3 inline-flex items-center gap-1 text-sm text-graphite hover:text-navy-900">
          <ChevronLeft className="size-4" /> {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.7rem,3vw,2.3rem)] leading-tight font-semibold tracking-[-0.03em]">{title}</h1>
          {body && <p className="mt-1.5 max-w-2xl text-[15px] leading-6 text-graphite">{body}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

export function Panel({ title, action, children, className = '', padded = true }) {
  return (
    <section className={`rounded-[var(--radius-card)] border border-ivory-200 bg-white ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-ivory-200 px-5 py-4">
          <h2 className="font-display text-[17px] font-semibold">{title}</h2>
          {action}
        </div>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  )
}

export function StatCard({ label, value, hint, icon: Icon, to }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-graphite">{label}</p>
        {Icon && (
          <span className="grid size-9 place-items-center rounded-full bg-ivory-100 text-navy-800">
            <Icon className="size-[18px]" aria-hidden />
          </span>
        )}
      </div>
      <p className="mt-2 font-display text-[28px] leading-none font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-2 text-xs text-mist">{hint}</p>}
    </>
  )
  const cls = 'block rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5'
  return to ? (
    <Link to={to} className={`${cls} transition-colors hover:border-ivory-300`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

const STATUS = {
  // bookings
  pending_payment: ['Awaiting payment', 'warning'],
  requested: ['Awaiting partner', 'gold'],
  confirmed: ['Confirmed', 'teal'],
  cancellation_requested: ['Cancellation requested', 'warning'],
  cancelled: ['Cancelled', 'neutral'],
  rejected: ['Rejected', 'danger'],
  completed: ['Completed', 'navy'],
  // packages
  draft: ['Draft', 'neutral'],
  pending_review: ['In review', 'gold'],
  published: ['Published', 'teal'],
  archived: ['Archived', 'neutral'],
  // reviews
  pending: ['Pending', 'gold'],
  approved: ['Approved', 'teal'],
  hidden: ['Hidden', 'neutral'],
  // trips & users
  planning: ['Planning', 'gold'],
  booked: ['Booked', 'teal'],
  active: ['Active', 'teal'],
  suspended: ['Suspended', 'danger'],
  // payments
  unpaid: ['Unpaid', 'warning'],
  paid: ['Paid (demo)', 'teal'],
  refunded: ['Refunded (demo)', 'neutral'],
  partially_refunded: ['Part refunded (demo)', 'neutral'],
}
const TONES = {
  neutral: 'bg-ivory-100 text-graphite',
  gold: 'bg-gold-100 text-gold-700',
  teal: 'bg-teal-50 text-teal-700',
  danger: 'bg-danger-50 text-danger-500',
  warning: 'bg-warning-50 text-warning-500',
  navy: 'bg-navy-900 text-ivory-50',
}
export const statusLabel = (s) => STATUS[s]?.[0] || s

export function StatusBadge({ status, className = '' }) {
  const [label, tone] = STATUS[status] || [status, 'neutral']
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${TONES[tone]} ${className}`}>
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {label}
    </span>
  )
}

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-graphite" role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden /> {label}
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-[var(--radius-card)] border border-danger-50 bg-danger-50/50 px-6 py-12 text-center">
      <AlertTriangle className="size-6 text-danger-500" aria-hidden />
      <p className="mt-3 font-semibold text-navy-900">{error?.status === 404 ? 'Not found' : 'This could not be loaded'}</p>
      <p className="mt-1 max-w-sm text-sm text-graphite">{error?.message || 'Something went wrong.'}</p>
      {onRetry && error?.status !== 404 && (
        <Button variant="outline" size="sm" className="mt-5" onClick={onRetry}>
          <RefreshCw className="size-4" /> Try again
        </Button>
      )}
    </div>
  )
}

export function Empty({ icon: Icon = Inbox, title, body, action }) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-ivory-300 bg-white/60 px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-ivory-100 text-graphite">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="mt-4 text-lg font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-sm text-[15px] leading-6 text-graphite">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

/** Renders loading / error / empty / content for a useResource result. */
export function ResourceView({ resource, isEmpty, empty, children }) {
  if (resource.loading) return <LoadingState />
  if (resource.error && resource.data === undefined) return <ErrorState error={resource.error} onRetry={resource.reload} />
  if (isEmpty?.(resource.data)) return empty
  return children(resource.data)
}

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-ivory-200">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
            value === t.value ? 'border-navy-900 text-navy-900' : 'border-transparent text-graphite hover:text-navy-900'
          }`}
        >
          {t.label}
          {t.count != null && <span className={`rounded-full px-1.5 text-xs ${value === t.value ? 'bg-navy-900 text-ivory-50' : 'bg-ivory-100 text-graphite'}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function FilterBar({ children }) {
  return <div className="mb-5 flex flex-col gap-3 rounded-[var(--radius-card)] border border-ivory-200 bg-white p-3 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>
}

export function StarInput({ value, onChange, id, invalid }) {
  return (
    <div id={id} role="radiogroup" aria-label="Rating" aria-invalid={invalid || undefined} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange(n)}
          className="rounded p-0.5"
        >
          <Star className={`size-7 transition-colors ${n <= value ? 'fill-gold-500 text-gold-500' : 'text-ivory-300'}`} />
        </button>
      ))}
    </div>
  )
}

export function Stars({ value, size = 'size-4' }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${size} ${n <= value ? 'fill-gold-500 text-gold-500' : 'text-ivory-300'}`} aria-hidden />
      ))}
    </span>
  )
}

/** Key–value list for detail pages. */
export function DetailList({ items }) {
  return (
    <dl className="divide-y divide-ivory-200 text-[15px]">
      {items.filter(Boolean).map(([k, v]) => (
        <div key={k} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:justify-between sm:gap-6">
          <dt className="text-graphite">{k}</dt>
          <dd className="font-medium text-navy-900 sm:text-right">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Table on wide screens, stacked cards on phones. */
export function DataTable({ columns, rows, rowKey = (r) => r._id, onRowClick, caption }) {
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-ivory-200 bg-white">
      <table className="hidden w-full text-left text-sm md:table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-ivory-50 text-xs text-graphite">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`px-4 py-3 font-medium ${c.align === 'right' ? 'text-right' : ''}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ivory-200">
          {rows.map((r) => (
            <tr key={rowKey(r)} className={onRowClick ? 'cursor-pointer hover:bg-ivory-50' : ''} onClick={onRowClick ? () => onRowClick(r) : undefined}>
              {columns.map((c) => (
                <td key={c.key} className={`px-4 py-3 align-middle ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}>
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-ivory-200 md:hidden">
        {rows.map((r) => (
          <li key={rowKey(r)} className="space-y-1.5 p-4 text-sm">
            {columns.map((c) => (
              <div key={c.key} className="flex items-start justify-between gap-4">
                <span className="shrink-0 text-xs text-mist">{c.label}</span>
                <span className="min-w-0 text-right">{c.render(r)}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  )
}
