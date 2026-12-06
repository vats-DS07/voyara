import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

/**
 * Accessible dialog: focus moves inside on open, Escape and the backdrop
 * close it, focus returns to the trigger on close, Tab stays inside.
 */
export default function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  const titleId = useId()
  const panelRef = useRef(null)
  const lastFocus = useRef(null)

  useEffect(() => {
    if (!open) return
    lastFocus.current = document.activeElement
    const panel = panelRef.current
    const focusables = () => panel?.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    const first = [...(focusables() || [])].find((el) => !el.disabled && el.dataset.closeButton === undefined)
    ;(first || panel)?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab') {
        const list = [...(focusables() || [])].filter((el) => !el.disabled)
        if (!list.length) return
        const [a, z] = [list[0], list[list.length - 1]]
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault()
          z.focus()
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault()
          a.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      lastFocus.current?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-navy-950/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`animate-toast relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[var(--radius-card)] bg-white shadow-lift outline-none sm:rounded-[var(--radius-card)] ${widths[size]}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ivory-200 px-6 pt-5 pb-4">
          <div>
            <h2 id={titleId} className="text-xl font-semibold">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm leading-6 text-graphite">{description}</p>}
          </div>
          <button data-close-button onClick={onClose} className="-mr-2 grid size-9 shrink-0 place-items-center rounded-lg text-mist hover:bg-ivory-100 hover:text-navy-900" aria-label="Close dialog">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-ivory-200 bg-ivory-50 px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
