import { Link } from 'react-router-dom'
import { Map, Ticket, Heart, Wallet, Plus, Sparkles, History, ArrowRight } from 'lucide-react'
import { PageTitle, Panel, StatCard, StatusBadge, LoadingState, Empty } from '../../components/dashboard/kit'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { useAuth } from '../../context/AuthContext'
import { listTrips } from '../../services/tripService'
import { listMyBookings } from '../../services/bookingService'
import { listSaved, listMyActivity, getMe } from '../../services/accountService'
import { recommendDestinations } from '../../services/catalogService'
import { photo, formatPrice, formatDate } from '../../lib/format'
import { CATEGORIES } from '../../data/destinations'

export default function TravellerOverview() {
  const { user } = useAuth()
  const trips = useResource(() => listTrips(), [])
  const bookings = useResource(() => listMyBookings({ limit: 50 }), [])
  const saved = useResource(() => listSaved(), [])
  const activity = useResource(() => listMyActivity(6), [])
  const me = useResource(() => getMe(), [])
  const savedDestIds = saved.data?.destinations.map((d) => d._id) || []
  const interests = me.data?.interests?.length ? me.data.interests : [...new Set((saved.data?.destinations || []).flatMap((d) => d.categories))]
  const recs = useResource(() => recommendDestinations(interests, savedDestIds), [interests.join(), savedDestIds.join()], { enabled: Boolean(me.data && saved.data) })

  const upcoming = (trips.data || []).filter((t) => t.daysUntilStart >= 0 && t.status !== 'cancelled' && t.status !== 'completed')
  const next = upcoming[0]
  const activeBookings = (bookings.data?.items || []).filter((b) => ['pending_payment', 'requested', 'confirmed', 'cancellation_requested'].includes(b.status))
  const spent = (trips.data || []).reduce((s, t) => s + t.spent, 0)

  return (
    <>
      <PageTitle
        title={`Hello, ${user.name.split(' ')[0]}`}
        body="Your trips, bookings and saved places at a glance."
        actions={
          <Button to="/traveller/trips/new">
            <Plus className="size-4" /> Plan a new trip
          </Button>
        }
      />

      {next ? <NextTrip trip={next} /> : !trips.loading && (
        <div className="mb-6">
          <Empty icon={Map} title="No upcoming trips" body="Start a plan for your next trip, or browse destinations for ideas." action={<Button to="/traveller/trips/new">Plan a trip</Button>} />
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Upcoming trips" value={trips.loading ? '–' : upcoming.length} icon={Map} to="/traveller/trips" />
        <StatCard label="Active bookings" value={bookings.loading ? '–' : activeBookings.length} icon={Ticket} to="/traveller/bookings" hint={activeBookings.some((b) => b.status === 'pending_payment') ? 'One needs payment' : undefined} />
        <StatCard label="Saved items" value={saved.loading ? '–' : saved.data.ids.length} icon={Heart} to="/traveller/saved" />
        <StatCard label="Logged expenses" value={trips.loading ? '–' : formatPrice(spent)} icon={Wallet} to="/traveller/budget" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Recent bookings" action={<Link to="/traveller/bookings" className="text-sm font-medium text-teal-600 hover:text-teal-700">View all</Link>} padded={false}>
          {bookings.loading ? (
            <LoadingState />
          ) : bookings.data.items.length ? (
            <ul className="divide-y divide-ivory-200">
              {bookings.data.items.slice(0, 4).map((b) => (
                <li key={b._id}>
                  <Link to={`/traveller/bookings/${b._id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-ivory-50">
                    <img src={photo(b.packageInfo.image, 160)} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{b.packageInfo.title}</p>
                      <p className="text-sm text-mist">
                        {formatDate(b.departureDate)} · {b.reference}
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-mist">No bookings yet. Browse packages to book your first trip.</p>
          )}
        </Panel>

        <Panel title="Recommended for you">
          {recs.loading || !recs.data ? (
            <LoadingState />
          ) : recs.data.length ? (
            <>
              <p className="mb-4 flex items-start gap-2 text-xs leading-5 text-mist">
                <Sparkles className="mt-0.5 size-3.5 shrink-0 text-gold-600" aria-hidden />
                Matched to your interests ({interests.map((i) => CATEGORIES.find((c) => c.id === i)?.label).filter(Boolean).join(', ') || 'popular picks'}). Simple rule-based matching.
              </p>
              <ul className="space-y-3">
                {recs.data.map((d) => (
                  <li key={d._id}>
                    <Link to={`/destinations/${d.slug}`} className="group flex items-center gap-3">
                      <img src={photo(d.images[0], 200)} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium group-hover:text-gold-700">{d.name}</span>
                        <span className="block truncate text-sm text-mist">{d.tagline}</span>
                      </span>
                      <ArrowRight className="size-4 text-mist" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-mist">Set your travel interests in Profile & settings to get recommendations.</p>
          )}
        </Panel>
      </div>

      <Panel title="Recent activity" className="mt-6">
        {activity.data?.length ? (
          <ul className="space-y-3">
            {activity.data.map((a) => (
              <li key={a._id} className="flex items-start gap-3 text-sm">
                <History className="mt-0.5 size-4 shrink-0 text-mist" aria-hidden />
                <span className="flex-1">{a.link ? <Link to={a.link} className="hover:text-gold-700">{a.text}</Link> : a.text}</span>
                <time className="shrink-0 text-xs text-mist">{formatDate(a.at, { year: undefined })}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-mist">Actions you take — new trips, bookings, reviews — will be listed here.</p>
        )}
      </Panel>
    </>
  )
}

function NextTrip({ trip }) {
  const d = trip.daysUntilStart
  return (
    <section className="relative overflow-hidden rounded-[var(--radius-media)] bg-navy-900 text-ivory-50" aria-label="Next trip">
      {trip.destinationInfo && <img src={photo(trip.destinationInfo.image, 1400)} alt="" className="absolute inset-0 img-cover opacity-45" />}
      <div className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-950/70 to-navy-950/10" />
      <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div>
          <p className="text-sm text-ivory-200">Next trip · {trip.destinationInfo?.name}</p>
          <h2 className="mt-1 text-3xl font-semibold sm:text-4xl">{trip.title}</h2>
          <p className="mt-2 text-ivory-200">
            {formatDate(trip.startDate)} – {formatDate(trip.endDate)} · {trip.travellers} travellers · {trip.itemCount} plans
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button to={`/traveller/trips/${trip._id}`} variant="gold" size="sm">
              Open itinerary
            </Button>
            <StatusBadge status={trip.status} className="self-center" />
          </div>
        </div>
        <div className="text-left sm:text-right" aria-label={`${d} days to go`}>
          <p className="font-display text-6xl leading-none font-semibold tabular-nums">{d}</p>
          <p className="mt-1 text-sm text-ivory-200">{d === 1 ? 'day to go' : d === 0 ? 'Starts today' : 'days to go'}</p>
        </div>
      </div>
    </section>
  )
}
