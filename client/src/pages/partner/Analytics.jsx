import { PageTitle, StatCard, LoadingState, ErrorState } from '../../components/dashboard/kit'
import { MonthlyBars, RankedBars } from '../../components/dashboard/Charts'
import useResource from '../../hooks/useResource'
import { getPartnerStats } from '../../services/partnerService'
import { formatPrice } from '../../lib/format'

export default function PartnerAnalytics() {
  const res = useResource(() => getPartnerStats(), [])
  if (res.loading) return <LoadingState />
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />
  const s = res.data
  const conversion = s.bookings.confirmed + s.bookings.completed + s.bookings.requested ? Math.round(((s.bookings.confirmed + s.bookings.completed) / (s.bookings.confirmed + s.bookings.completed + s.bookings.requested)) * 100) : null
  return (
    <>
      <PageTitle title="Analytics" body="Calculated from bookings on your packages. Revenue figures are from demo payments only." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Demo revenue" value={formatPrice(s.revenueMock)} />
        <StatCard label="Confirmed + completed" value={s.bookings.confirmed + s.bookings.completed} />
        <StatCard label="Confirmation rate" value={conversion == null ? '—' : `${conversion}%`} hint="Of paid requests" />
        <StatCard label="Average rating" value={s.averageRating ?? '—'} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <MonthlyBars title="Bookings received per month" data={s.bookingsByMonth.map((m) => ({ month: m.month, value: m.count }))} />
        <MonthlyBars title="Demo revenue per month" money data={s.bookingsByMonth.map((m) => ({ month: m.month, value: m.amount }))} />
      </div>
      <div className="mt-6">
        <RankedBars title="Demo revenue by package (all time)" money data={s.revenueByPackage.map((r) => ({ label: r.title, value: r.amount }))} empty="No paid bookings yet." />
      </div>
    </>
  )
}
