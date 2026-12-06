import { Link } from 'react-router-dom'
import { Users, Package, ShieldCheck, Ticket, IndianRupee, MapPinned, History } from 'lucide-react'
import { PageTitle, Panel, StatCard, LoadingState, ErrorState, StatusBadge } from '../../components/dashboard/kit'
import { MonthlyBars, RankedBars } from '../../components/dashboard/Charts'
import useResource from '../../hooks/useResource'
import { getAdminStats } from '../../services/adminService'
import { formatPrice, formatDate } from '../../lib/format'

export default function AdminOverview() {
  const res = useResource(() => getAdminStats(), [])
  if (res.loading) return <LoadingState />
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />
  const s = res.data
  const queue = [
    s.packages.pending && { to: '/admin/packages?status=pending_review', label: `${s.packages.pending} ${s.packages.pending === 1 ? 'package' : 'packages'} waiting for review` },
    s.reviews.pending && { to: '/admin/reviews', label: `${s.reviews.pending} ${s.reviews.pending === 1 ? 'review' : 'reviews'} to moderate` },
    s.users.unverifiedPartners && { to: '/admin/users?role=partner', label: `${s.users.unverifiedPartners} unverified ${s.users.unverifiedPartners === 1 ? 'partner' : 'partners'}` },
  ].filter(Boolean)

  return (
    <>
      <PageTitle title="Platform overview" body="Health of the Voyara catalogue, bookings and community." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Travellers / partners" value={`${s.users.travellers} / ${s.users.partners}`} icon={Users} to="/admin/users" hint={s.users.suspended ? `${s.users.suspended} suspended` : undefined} />
        <StatCard label="Published packages" value={s.packages.published} icon={Package} to="/admin/packages" hint={`${s.destinations.active} active destinations`} />
        <StatCard label="Bookings" value={s.bookings.total} icon={Ticket} to="/admin/bookings" />
        <StatCard label="Demo revenue" value={formatPrice(s.revenueMock)} icon={IndianRupee} to="/admin/reports" hint="Mock payments only" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <Panel title="Needs attention">
          {queue.length ? (
            <ul className="space-y-2">
              {queue.map((q) => (
                <li key={q.to}>
                  <Link to={q.to} className="flex items-center gap-3 rounded-[var(--radius-control)] border border-ivory-200 px-4 py-3 hover:border-ivory-300 hover:bg-ivory-50">
                    <ShieldCheck className="size-5 shrink-0 text-gold-600" aria-hidden />
                    <span className="font-medium">{q.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-mist">Nothing waiting. Moderation queues are empty.</p>
          )}
          <h3 className="mt-6 mb-3 font-display font-semibold">Bookings by status</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {s.bookings.byStatus.map((b) => (
              <li key={b.status}>
                <Link to={`/admin/bookings?status=${b.status}`} className="flex items-center justify-between gap-2 rounded-lg bg-ivory-50 px-3 py-2 text-sm hover:bg-ivory-100">
                  <StatusBadge status={b.status} />
                  <span className="font-semibold tabular-nums">{b.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <MonthlyBars title="Bookings created per month" data={s.bookingsByMonth.map((m) => ({ month: m.month, value: m.count }))} height={280} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <RankedBars title="Most booked destinations" data={s.topDestinations.map((d) => ({ label: d.name, value: d.count }))} />
        <Panel title="Recent activity">
          {s.recentActivity.length ? (
            <ul className="space-y-3">
              {s.recentActivity.map((a) => (
                <li key={a._id} className="flex items-start gap-3 text-sm">
                  <History className="mt-0.5 size-4 shrink-0 text-mist" aria-hidden />
                  <span className="flex-1">
                    <span className="font-medium">{a.userName}</span> — {a.text}
                  </span>
                  <time className="shrink-0 text-xs text-mist">{formatDate(a.at, { year: undefined })}</time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 text-sm text-mist">
              <MapPinned className="size-4" aria-hidden /> Activity across the platform appears here as people use it.
            </p>
          )}
        </Panel>
      </div>
    </>
  )
}
