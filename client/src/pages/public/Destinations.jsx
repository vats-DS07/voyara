import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, Compass, X } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Pagination from '../../components/ui/Pagination'
import DestinationCard from '../../components/cards/DestinationCard'
import Button from '../../components/ui/Button'
import { EmptyState, Skeleton } from '../../components/ui'
import { CATEGORIES, MONTHS } from '../../data/destinations'
import { CONTINENT_OPTIONS as CONTINENTS } from '../../services/adminService'
import useResource from '../../hooks/useResource'
import { listDestinations } from '../../services/catalogService'

const PAGE_SIZE = 9
const SORTS = {
  featured: { label: 'Featured first' },
  'price-asc': { label: 'Price: low to high' },
  'price-desc': { label: 'Price: high to low' },
  rating: { label: 'Highest rated' },
  name: { label: 'Name (A–Z)' },
}

export default function Destinations() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const category = params.get('category') || ''
  const continent = params.get('continent') || ''
  const month = params.get('month') || ''
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'featured'
  const page = Math.max(1, Number(params.get('page')) || 1)

  const [search, setSearch] = useState(q)
  // Keep the search box in sync when the URL changes (e.g. Clear filters).
  const [syncedQ, setSyncedQ] = useState(q)
  if (q !== syncedQ) {
    setSyncedQ(q)
    setSearch(q)
  }

  const update = (patch) => {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: true })
  }

  const res = useResource(() => listDestinations({ q, category, continent, month, sort, page, limit: PAGE_SIZE }), [q, category, continent, month, sort, page])
  const loading = res.loading
  const results = res.data?.items || []
  const total = res.data?.total || 0
  const pageCount = res.data?.totalPages || 1
  const current = results
  const activeFilters = [q, category, continent, month].filter(Boolean).length

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Destinations' }]}
        title="Explore destinations"
        body="Filter by the kind of trip you want, the region, or the month you can travel. Each destination lists its best season and the packages available."
      />

      <section className="container-page py-10 md:py-14">
        {/* Filters */}
        <div className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-4 shadow-soft sm:p-5">
          <form
            className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_1fr]"
            onSubmit={(e) => {
              e.preventDefault()
              update({ q: search.trim() })
            }}
          >
            <div className="relative">
              <label htmlFor="dest-search" className="sr-only">
                Search destinations
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mist" aria-hidden />
              <input
                id="dest-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onBlur={() => search.trim() !== q && update({ q: search.trim() })}
                placeholder="Search by name, country or region"
                className="field-input pl-10"
              />
            </div>
            <label className="sr-only" htmlFor="dest-continent">
              Region
            </label>
            <select id="dest-continent" className="field-input" value={continent} onChange={(e) => update({ continent: e.target.value })}>
              <option value="">All regions</option>
              {CONTINENTS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="dest-month">
              Travel month
            </label>
            <select id="dest-month" className="field-input" value={month} onChange={(e) => update({ month: e.target.value })}>
              <option value="">Any month</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  Good in {m}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="dest-sort">
              Sort by
            </label>
            <select id="dest-sort" className="field-input" value={sort} onChange={(e) => update({ sort: e.target.value === 'featured' ? '' : e.target.value })}>
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Category">
            <button
              onClick={() => update({ category: '' })}
              aria-pressed={!category}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                !category ? 'border-navy-900 bg-navy-900 text-ivory-50' : 'border-ivory-300 text-graphite hover:border-navy-600'
              }`}
            >
              All
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => update({ category: category === c.id ? '' : c.id })}
                aria-pressed={category === c.id}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  category === c.id ? 'border-navy-900 bg-navy-900 text-ivory-50' : 'border-ivory-300 text-graphite hover:border-navy-600'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-graphite" aria-live="polite">
            <SlidersHorizontal className="mr-1.5 inline size-4 text-mist" aria-hidden />
            {loading ? 'Loading destinations…' : `${total} ${total === 1 ? 'destination' : 'destinations'}`}
            {month && !loading && ` good to visit in ${MONTHS[Number(month) - 1]}`}
          </p>
          {activeFilters > 0 && (
            <button onClick={() => setParams({}, { replace: true })} className="inline-flex items-center gap-1 text-sm font-medium text-navy-900 hover:text-gold-700">
              <X className="size-4" /> Clear filters
            </button>
          )}
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[4/3]" />
              ))}
            </div>
          ) : res.error ? (
            <EmptyState icon={Compass} title="Destinations could not be loaded" body={res.error.message} action={<Button variant="outline" onClick={res.reload}>Try again</Button>} />
          ) : current.length === 0 ? (
            <EmptyState
              icon={Compass}
              title="No destinations match these filters"
              body="Try another month or region, or clear the filters to see all destinations."
              action={
                <Button variant="outline" onClick={() => setParams({}, { replace: true })}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {current.map((d) => (
                <DestinationCard key={d._id} destination={d} />
              ))}
            </div>
          )}
        </div>

        {!loading && (
          <Pagination
            page={Math.min(page, pageCount || 1)}
            pageCount={pageCount}
            onChange={(p) => {
              update({ page: p > 1 ? String(p) : '' })
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        )}
      </section>
    </>
  )
}
