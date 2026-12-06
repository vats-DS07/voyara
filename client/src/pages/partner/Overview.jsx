import { Link } from 'react-router-dom'
import { Inbox, Package, Star, IndianRupee, Plus, CalendarClock, AlertTriangle } from 'lucide-react'
import { PageTitle, Panel, StatCard, StatusBadge, LoadingState, ErrorState } from '../../components/dashboard/kit'
import { MonthlyBars } from '../../components/dashboard/Charts'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { useAuth } from '../../context/AuthContext'
import { getPartnerStats } from '../../services/partnerService'
import { listPartnerBookings } from '../../services/bookingService'
import { formatPrice, formatDate } from '../../lib/format'

export default function PartnerOverview() {
  const { user } = useAuth()
  const stats = useResource(() => getPartnerStats(), [])
  const requests = useResource(() => listPartnerBookings({ status: 'requested', limit: 5 }), [])
  const cancels = useResource(() => listPartnerBookings({ status: 'cancellation_requested', limit: 5 }), [])

  if (stats.loading) return <LoadingState />
  if (stats.error) return <ErrorState error={stats.error} onRetry={stats.reload} />
  const s = stats.data
  const todo = [...(requests.data?.items || []), ...(cancels.data?.items || [])]

  return (
    <>
      <PageTitle
        title={user.name}
        body="Requests that need you, upcoming departures and how your packages are doing."
        actions={
          <Button to="/partner/packages/new">
            <Plus className="size-4" /> New package
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Requests to answer" value={s.bookings.requested + s.bookings.cancellationRequests} icon={Inbox} to="/partner/bookings" hint={s.bookings.cancellationRequests ? `${s.bookings.cancellationRequests} cancellation` : undefined} />
        <StatCard label="Published packages" value={s.packages.published} icon={Package} to="/partner/packages" hint={s.packages.pending ? `${s.packages.pending} in review` : s.packages.draft ? `${s.packages.draft} drafts` : undefined} />
        <StatCard label="Average rating" value={s.averageRating ?? '—'} icon={Star} to="/partner/reviews" />
        <StatCard label="Demo revenue" value={formatPrice(s.revenueMock)} icon={IndianRupee} to="/partner/analytics" hint="Mock payments, not real money" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Panel title="Needs your decision" action={<Link to="/partner/bookings" className="text-sm font-medium text-teal-600 hover:text-teal-700">All requests</Link>} padded={false}>
          {todo.length ? (
            <ul className="divide-y divide-ivory-200">
              {todo.map((b) => (
                <li key={b._id}>
                  <Link to={`/partner/bookings/${b._id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-ivory-50">
                    {b.status === 'cancellation_requested' ? <AlertTriangle className="size-5 shrink-0 text-warning-500" aria-hidden /> : <Inbox className="size-5 shrink-0 text-gold-600" aria-hidden />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {b.travellerInfo?.name} · {b.packageInfo.title}
                      </p>
                      <p className="text-sm text-mist">
                        {formatDate(b.departureDate)} · {b.travellersCount} travellers · {formatPrice(b.totalAmount)}
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-mist">You are all caught up. New requests appear here.</p>
          )}
        </Panel>

        <Panel title="Upcoming departures" action={<Link to="/partner/availability" className="text-sm font-medium text-teal-600 hover:text-teal-700">Manage</Link>} padded={false}>
          {s.upcomingDepartures.length ? (
            <ul className="divide-y divide-ivory-200">
              {s.upcomingDepartures.map((d) => (
                <li key={d.id} className="flex items-center gap-4 px-5 py-3.5">
                  <CalendarClock className="size-5 shrink-0 text-teal-500" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{d.packageTitle}</p>
                    <p className="text-sm text-mist">{formatDate(d.startDate)}</p>
                  </div>
                  <div className="w-24 text-right">
                    <p className="text-sm font-medium tabular-nums">
                      {d.seatsBooked}/{d.seatsTotal}
                    </p>
                    <div className="mt-1 h-1.5 rounded-full bg-ivory-100" aria-hidden>
                      <div className="h-full rounded-full bg-teal-500" style={{ width: `${(d.seatsBooked / d.seatsTotal) * 100}%` }} />
                    </div>
                    <p className="sr-only">
                      {d.seatsBooked} of {d.seatsTotal} seats booked
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-mist">No upcoming departures. Add dates under Availability.</p>
          )}
        </Panel>
      </div>

      <div className="mt-6">
        <MonthlyBars title="Booking requests received" data={s.bookingsByMonth.map((m) => ({ month: m.month, value: m.count }))} />
      </div>
    </>
  )
}
