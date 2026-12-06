import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'

const VARIANTS = {
  primary: 'bg-navy-900 text-ivory-50 hover:bg-navy-700 shadow-soft',
  gold: 'bg-gold-500 text-navy-950 hover:bg-gold-300 shadow-soft',
  outline: 'border border-navy-900/15 bg-white text-navy-900 hover:border-navy-900/40',
  ghost: 'text-navy-900 hover:bg-ivory-100',
  light: 'bg-ivory-50 text-navy-900 hover:bg-white',
  'outline-light': 'border border-white/35 text-white hover:bg-white/10',
  danger: 'bg-danger-500 text-white hover:brightness-110',
}

const SIZES = {
  sm: 'h-9 px-3.5 text-sm gap-1.5',
  md: 'h-11 px-5 text-[15px] gap-2',
  lg: 'h-13 px-7 text-base gap-2.5',
  icon: 'size-10 justify-center',
}

/**
 * One button for the whole app.
 * - Pass `to` to render a router <Link>, `href` for an external link.
 * - `loading` disables the button and shows a spinner.
 */
export default function Button({
  variant = 'primary',
  size = 'md',
  to,
  href,
  loading = false,
  disabled,
  className = '',
  children,
  ...props
}) {
  const classes = `inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] font-semibold font-display tracking-[-0.005em] transition-[background-color,border-color,filter,transform] duration-200 active:translate-y-px disabled:opacity-55 disabled:active:translate-y-0 ${VARIANTS[variant]} ${SIZES[size]} ${className}`

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    )
  }
  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    )
  }
  return (
    <button className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}
