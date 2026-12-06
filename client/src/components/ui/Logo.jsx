import { Link } from 'react-router-dom'

export default function Logo({ tone = 'dark', className = '' }) {
  const text = tone === 'light' ? 'text-ivory-50' : 'text-navy-900'
  return (
    <Link to="/" className={`group inline-flex items-center gap-2.5 ${className}`} aria-label="Voyara home">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="8" className={tone === 'light' ? 'fill-ivory-50' : 'fill-navy-900'} />
        <path d="M8 9h3.8L16 20.3 20.2 9H24l-6.2 15h-3.6z" className="fill-gold-500" />
      </svg>
      <span className={`font-display text-[19px] font-bold tracking-[0.18em] ${text}`}>VOYARA</span>
    </Link>
  )
}
