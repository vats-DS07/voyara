import { Download } from 'lucide-react'
import { PageTitle, StatCard, LoadingState, ErrorState, DataTable, StatusBadge } from '../../components/dashboard/kit'
import { MonthlyBars, RankedBars } from '../../components/dashboard/Charts'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { getAdminStats } from '../../services/adminService'
import { formatPrice } from '../../lib/format'

export default function AdminReports() {
  const res = useResource(() => getAdminStats(), [])
  if (res.loading) return <LoadingState />
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />
  const s = res.data

  const downloadCsv = () => {
    const rows = [['Month', 'Bookings created', 'Demo revenue (INR)'], ...s.bookingsByMonth.map((m) => [m.month, m.count, m.amount])]
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href: url, download: 'voyara-bookings-by-month.csv' })
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageTitle
        title="Reports"
        body="Platform figures calculated from the current data. Revenue is from demo payments only."
        actions={
          <Button variant="outline" onClick={downloadCsv}>
            <Download className="size-4" /> Export monthly CSV
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Demo revenue" value={formatPrice(s.revenueMock)} />
        <StatCard label="Bookings" value={s.bookings.total} />
        <StatCard label="Active destinations" value={`${s.destinations.active} of ${s.destinations.total}`} />
        <StatCard label="Reviews pending" value={s.reviews.pending} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <MonthlyBars title="Bookings created per month" data={s.bookingsByMonth.map((m) => ({ month: m.month, value: m.count }))} />
        <MonthlyBars title="Demo revenue per month" money data={s.bookingsByMonth.map((m) => ({ month: m.month, value: m.amount }))} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <RankedBars title="Bookings by destination" data={s.topDestinations.map((d) => ({ label: d.name, value: d.count }))} />
        <div>
          <h2 className="mb-3 font-display text-[17px] font-semibold">Bookings by status</h2>
          <DataTable caption="Bookings by status" rowKey={(r) => r.status} rows={s.bookings.byStatus} columns={[{ key: 's', label: 'Status', render: (r) => <StatusBadge status={r.status} /> }, { key: 'c', label: 'Bookings', align: 'right', render: (r) => r.count }]} />
        </div>
      </div>
    </>
  )
}
