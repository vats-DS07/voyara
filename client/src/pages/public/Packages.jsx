import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, PackageOpen, X, SlidersHorizontal } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Pagination from '../../components/ui/Pagination'
import PackageCard from '../../components/cards/PackageCard'
import Button from '../../components/ui/Button'
import { EmptyState, Skeleton, DemoNote } from '../../components/ui'
import { CATEGORIES } from '../../data/destinations'
import useResource from '../../hooks/useResource'
import { listPackages, listDestinations } from '../../services/catalogService'

const PAGE_SIZE = 9
const DURATIONS = {
  short: { label: 'Up to 4 days' },
  medium: { label: '5–6 days' },
  long: { label: '7 days or more' },
}
const BUDGETS = {
  60000: 'Under ₹60,000',
  120000: 'Under ₹1,20,000',
  200000: 'Under ₹2,00,000',
}
const SORTS = {
  featured: { label: 'Featured first' },
  'price-asc': { label: 'Price: low to high' },
  'price-desc': { label: 'Price: high to low' },
  rating: { label: 'Highest rated' },
  duration: { label: 'Shortest first' },
}

export default function Packages() {
  const [params, setParams] = useSearchParams()
  const get = (k) => params.get(k) || ''
  const q = get('q')
  const destination = get('destination')
  const category = get('category')
  const duration = DURATIONS[get('duration')] ? get('duration') : ''
  const budget = BUDGETS[get('budget')] ? get('budget') : ''
  const sort = SORTS[get('sort')] ? get('sort') : 'featured'
  const page = Math.max(1, Number(get('page')) || 1)

  const [search, setSearch] = useState(q)
  const [filtersOpen, setFiltersOpen] = useState(false)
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

  const res = useResource(
    () => listPackages({ q, destination, category, duration, maxPrice: budget, sort, page, limit: PAGE_SIZE }),
    [q, destination, category, duration, budget, sort, page],
  )
  const dests = useResource(() => listDestinations({ limit: 100, sort: 'name' }), [])
  const loading = res.loading
  const total = res.data?.total || 0
  const pageCount = res.data?.totalPages || 1
  const current = res.data?.items || []
  const hasFilters = [q, destination, category, duration, budget].some(Boolean)
  const clear = () => setParams({}, { replace: true })

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Packages' }]}
        title="Travel packages"
        body="Ready-made trips from Voyara partners. Each package shows its departures, what is included and its cancellation terms."
      />

      <section className="container-page grid gap-10 py-10 md:py-14 lg:grid-cols-[260px_1fr]">
        {/* Filters */}
        <aside aria-label="Filter packages" className="lg:sticky lg:top-24 lg:self-start">
          <Button
            variant="outline"
            className="w-full lg:hidden"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            aria-controls="package-filters"
          >
            <SlidersHorizontal className="size-4" />
            {filtersOpen ? 'Hide filters' : `Filters${hasFilters ? ' (on)' : ''}`}
          </Button>
          <form
            id="package-filters"
            onSubmit={(e) => {
              e.preventDefault()
              update({ q: search.trim() })
            }}
            className={`mt-3 space-y-5 rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5 lg:mt-0 lg:block ${filtersOpen ? 'block' : 'hidden'}`}
          >
            <div className="relative">
              <label htmlFor="pkg-search" className="field-label">
                Search
              </label>
              <Search className="pointer-events-none absolute bottom-3 left-3.5 size-4 text-mist" aria-hidden />
              <input
                id="pkg-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onBlur={() => search.trim() !== q && update({ q: search.trim() })}
                placeholder="Package or place"
                className="field-input pl-10"
              />
            </div>
            <FilterSelect id="pkg-dest" label="Destination" value={destination} onChange={(v) => update({ destination: v })}>
              <option value="">Any destination</option>
              {dests.data?.items.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect id="pkg-cat" label="Trip type" value={category} onChange={(v) => update({ category: v })}>
              <option value="">Any type</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect id="pkg-dur" label="Length" value={duration} onChange={(v) => update({ duration: v })}>
              <option value="">Any length</option>
              {Object.entries(DURATIONS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect id="pkg-budget" label="Price per person" value={budget} onChange={(v) => update({ budget: v })}>
              <option value="">Any price</option>
              {Object.entries(BUDGETS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </FilterSelect>
            {hasFilters && (
              <Button type="button" variant="ghost" size="sm" className="w-full" onClick={clear}>
                <X className="size-4" /> Clear filters
              </Button>
            )}
          </form>
          <DemoNote className="mt-4 px-1">Prices, partners and seat counts are demo data, not live availability.</DemoNote>
        </aside>

        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-graphite" aria-live="polite">
              {loading ? 'Loading packages…' : `${total} ${total === 1 ? 'package' : 'packages'}`}
            </p>
            <div className="flex items-center gap-2">
              <label htmlFor="pkg-sort" className="text-sm text-mist">
                Sort
              </label>
              <select id="pkg-sort" className="field-input w-auto py-2" value={sort} onChange={(e) => update({ sort: e.target.value === 'featured' ? '' : e.target.value })}>
                {Object.entries(SORTS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-[430px]" />
              ))}
            </div>
          ) : res.error ? (
            <EmptyState icon={PackageOpen} title="Packages could not be loaded" body={res.error.message} action={<Button variant="outline" onClick={res.reload}>Try again</Button>} />
          ) : current.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title="No packages match these filters"
              body="Widen the price range or trip length, or clear the filters to see every package."
              action={
                <Button variant="outline" onClick={clear}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {current.map((p) => (
                <PackageCard key={p._id} pkg={p} />
              ))}
            </div>
          )}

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
        </div>
      </section>
    </>
  )
}

function FilterSelect({ id, label, value, onChange, children }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <select id={id} className="field-input" value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </div>
  )
}
