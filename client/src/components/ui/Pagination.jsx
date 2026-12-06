import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function Pagination({ page, pageCount, onChange }) {
  if (pageCount <= 1) return null
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1)
  const base = 'grid size-10 place-items-center rounded-[var(--radius-control)] text-sm font-medium transition-colors'
  return (
    <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-1.5">
      <button
        className={`${base} border border-ivory-300 bg-white hover:border-navy-600 disabled:opacity-40`}
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        aria-label="Previous page"
      >
        <ChevronLeft className="size-4" />
      </button>
      {pages.map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          aria-current={p === page ? 'page' : undefined}
          className={`${base} ${p === page ? 'bg-navy-900 text-ivory-50' : 'text-graphite hover:bg-ivory-100'}`}
        >
          {p}
        </button>
      ))}
      <button
        className={`${base} border border-ivory-300 bg-white hover:border-navy-600 disabled:opacity-40`}
        onClick={() => onChange(page + 1)}
        disabled={page === pageCount}
        aria-label="Next page"
      >
        <ChevronRight className="size-4" />
      </button>
    </nav>
  )
}
