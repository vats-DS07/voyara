import { useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, CalendarDays, Users, Search, Minus, Plus } from 'lucide-react'
import { MONTHS } from '../../data/destinations'
import useResource from '../../hooks/useResource'
import { listDestinations } from '../../services/catalogService'

/**
 * The hero search, styled as a boarding pass: three fields on the
 * ticket, a perforation, and the search action on the stub.
 */
export default function SearchTicket() {
  const navigate = useNavigate()
  const listId = useId()
  const [query, setQuery] = useState('')
  const [month, setMonth] = useState('')
  const [travellers, setTravellers] = useState(2)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const blurTimer = useRef()
  const all = useResource(() => listDestinations({ limit: 100 }), [])
  const destinations = useMemo(() => all.data?.items || [], [all.data])

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return destinations.slice(0, 5)
    return destinations
      .filter((d) => `${d.name} ${d.country} ${d.continent}`.toLowerCase().includes(q))
      .slice(0, 6)
  }, [query, destinations])

  const goTo = (d) => navigate(`/destinations/${d.slug}?travellers=${travellers}${month ? `&month=${month}` : ''}`)

  const submit = (e) => {
    e.preventDefault()
    if (active >= 0 && suggestions[active]) return goTo(suggestions[active])
    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query.trim())
    if (month) params.set('month', month)
    params.set('travellers', travellers)
    navigate(`/destinations?${params}`)
  }

  const onKeyDown = (e) => {
    if (!open) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, suggestions.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, -1))
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      role="search"
      aria-label="Search destinations"
      className="relative grid overflow-visible rounded-[22px] bg-white text-navy-900 shadow-ticket md:grid-cols-[1fr_auto]"
    >
      <div className="grid divide-y divide-ivory-200 md:grid-cols-[1.5fr_1fr_0.9fr] md:divide-x md:divide-y-0">
        {/* Destination */}
        <div className="relative px-5 py-4 md:px-6 md:py-5">
          <label htmlFor="search-where" className="flex items-center gap-1.5 text-xs font-medium text-mist">
            <MapPin className="size-3.5 text-gold-600" aria-hidden /> Where to
          </label>
          <input
            id="search-where"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setOpen(true)
              setActive(-1)
            }}
            onFocus={() => {
              clearTimeout(blurTimer.current)
              setOpen(true)
            }}
            onBlur={() => (blurTimer.current = setTimeout(() => setOpen(false), 120))}
            onKeyDown={onKeyDown}
            placeholder="Kyoto, the Dolomites, Kerala…"
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            className="mt-1 w-full bg-transparent font-display text-lg font-semibold text-navy-900 outline-none placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:text-mist"
          />
          {open && (
            <ul
              id={listId}
              role="listbox"
              className="absolute top-full left-3 z-30 mt-2 w-[min(22rem,calc(100vw-3rem))] rounded-[var(--radius-card)] border border-ivory-200 bg-white p-1.5 shadow-lift"
            >
              {suggestions.length === 0 ? (
                <li className="px-3 py-3 text-sm text-mist">No destinations match “{query}”. Press search to see all.</li>
              ) : (
                <>
                  {!query && <li className="px-3 pt-2 pb-1 text-xs text-mist">Popular right now</li>}
                  {suggestions.map((d, i) => (
                    <li
                      key={d._id}
                      id={`${listId}-${i}`}
                      role="option"
                      aria-selected={active === i}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        goTo(d)
                      }}
                      onMouseEnter={() => setActive(i)}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm ${
                        active === i ? 'bg-ivory-100' : ''
                      }`}
                    >
                      <span className="font-medium text-navy-900">{d.name}</span>
                      <span className="text-mist">{d.country}</span>
                    </li>
                  ))}
                </>
              )}
            </ul>
          )}
        </div>

        {/* Month */}
        <div className="px-5 py-4 md:px-6 md:py-5">
          <label htmlFor="search-month" className="flex items-center gap-1.5 text-xs font-medium text-mist">
            <CalendarDays className="size-3.5 text-gold-600" aria-hidden /> When
          </label>
          <select
            id="search-month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="mt-1 w-full cursor-pointer appearance-none bg-transparent font-display text-lg font-semibold text-navy-900 outline-none"
          >
            <option value="">Any month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {/* Travellers */}
        <div className="px-5 py-4 md:px-6 md:py-5">
          <span id="search-travellers" className="flex items-center gap-1.5 text-xs font-medium text-mist">
            <Users className="size-3.5 text-gold-600" aria-hidden /> Travellers
          </span>
          <div className="mt-1 flex items-center justify-between gap-2" role="group" aria-labelledby="search-travellers">
            <button
              type="button"
              onClick={() => setTravellers((t) => Math.max(1, t - 1))}
              disabled={travellers <= 1}
              className="grid size-7 place-items-center rounded-full border border-ivory-300 text-graphite hover:border-navy-600 disabled:opacity-40"
              aria-label="Fewer travellers"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="font-display text-lg font-semibold tabular-nums" aria-live="polite">
              {travellers}
            </span>
            <button
              type="button"
              onClick={() => setTravellers((t) => Math.min(12, t + 1))}
              disabled={travellers >= 12}
              className="grid size-7 place-items-center rounded-full border border-ivory-300 text-graphite hover:border-navy-600 disabled:opacity-40"
              aria-label="More travellers"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Stub */}
      <div className="relative flex items-stretch p-3 md:p-3 md:pl-6">
        <span aria-hidden className="perforation absolute top-4 bottom-4 left-0 hidden w-1 md:block" />
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-[14px] bg-navy-900 px-7 py-4 font-display text-base font-semibold text-ivory-50 transition-colors hover:bg-navy-700 md:w-auto"
        >
          <Search className="size-[18px] text-gold-300" aria-hidden />
          Search
        </button>
      </div>
    </form>
  )
}
