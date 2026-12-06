import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Map, Search, CalendarDays, Users, ListChecks } from 'lucide-react'
import { PageTitle, ResourceView, Empty, StatusBadge, FilterBar } from '../../components/dashboard/kit'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { listTrips } from '../../services/tripService'
import { photo, formatDate, formatPrice } from '../../lib/format'

const STATUSES = [
  ['', 'All trips'],
  ['planning', 'Planning'],
  ['booked', 'Booked'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
]

export default function Trips() {
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const res = useResource(() => listTrips({ status, q }), [status, q])

  return (
    <>
      <PageTitle
        title="My trips"
        body="Every trip you are planning or have taken, with its day-by-day itinerary."
        actions={
          <Button to="/traveller/trips/new">
            <Plus className="size-4" /> New trip
          </Button>
        }
      />
      <FilterBar>
        <div className="relative flex-1">
          <label htmlFor="trip-q" className="sr-only">
            Search trips
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mist" aria-hidden />
          <input id="trip-q" className="field-input pl-10" placeholder="Search by trip or destination" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <label htmlFor="trip-status" className="sr-only">
          Status
        </label>
        <select id="trip-status" className="field-input sm:w-48" value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUSES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </FilterBar>

      <ResourceView
        resource={res}
        isEmpty={(d) => !d.length}
        empty={
          <Empty
            icon={Map}
            title={q || status ? 'No trips match' : 'No trips yet'}
            body={q || status ? 'Try another search or status.' : 'Create a trip, pick a destination and dates, then plan each day.'}
            action={!q && !status && <Button to="/traveller/trips/new">Plan your first trip</Button>}
          />
        }
      >
        {(trips) => (
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {trips.map((t) => (
              <li key={t._id}>
                <Link to={`/traveller/trips/${t._id}`} className="group block overflow-hidden rounded-[var(--radius-card)] border border-ivory-200 bg-white transition-shadow hover:shadow-lift">
                  <div className="relative aspect-[16/9] bg-ivory-100">
                    {t.destinationInfo && <img src={photo(t.destinationInfo.image, 700)} alt="" className="img-cover" loading="lazy" />}
                    <StatusBadge status={t.status} className="absolute top-3 left-3 bg-white/95" />
                    {t.daysUntilStart > 0 && t.status !== 'completed' && t.status !== 'cancelled' && (
                      <span className="absolute top-3 right-3 rounded-full bg-navy-900/85 px-2.5 py-1 text-xs font-medium text-ivory-50">in {t.daysUntilStart} days</span>
                    )}
                  </div>
                  <div className="p-5">
                    <p className="text-sm text-mist">
                      {t.destinationInfo?.name}, {t.destinationInfo?.country}
                    </p>
                    <h2 className="mt-0.5 text-lg font-semibold group-hover:text-gold-700">{t.title}</h2>
                    <ul className="mt-3 space-y-1.5 text-sm text-graphite">
                      <li className="flex items-center gap-2">
                        <CalendarDays className="size-4 text-teal-500" aria-hidden /> {formatDate(t.startDate)} – {formatDate(t.endDate)} ({t.days} days)
                      </li>
                      <li className="flex items-center gap-2">
                        <Users className="size-4 text-teal-500" aria-hidden /> {t.travellers} {t.travellers === 1 ? 'traveller' : 'travellers'}
                      </li>
                      <li className="flex items-center gap-2">
                        <ListChecks className="size-4 text-teal-500" aria-hidden /> {t.itemCount} itinerary {t.itemCount === 1 ? 'item' : 'items'}
                      </li>
                    </ul>
                    {t.budget > 0 && (
                      <div className="mt-4 border-t border-ivory-200 pt-3">
                        <div className="flex justify-between text-xs text-graphite">
                          <span>Spent {formatPrice(t.spent)}</span>
                          <span>Budget {formatPrice(t.budget)}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ivory-100" role="progressbar" aria-valuenow={Math.round((t.spent / t.budget) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Budget used">
                          <div className={`h-full rounded-full ${t.spent > t.budget ? 'bg-danger-500' : 'bg-teal-500'}`} style={{ width: `${Math.min(100, (t.spent / t.budget) * 100)}%` }} />
                        </div>
                      </div>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </ResourceView>
    </>
  )
}
