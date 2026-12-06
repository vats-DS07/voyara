import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Ticket, Search, CheckCheck } from 'lucide-react'
import { PageTitle, ResourceView, Empty, StatusBadge, DataTable, FilterBar, statusLabel } from '../../components/dashboard/kit'
import Pagination from '../../components/ui/Pagination'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { listAllBookings, completePastBookings } from '../../services/bookingService'
import { formatDate, formatPrice } from '../../lib/format'

const STATUSES = ['pending_payment', 'requested', 'confirmed', 'cancellation_requested', 'completed', 'cancelled', 'rejected']

export default function AdminBookings() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const res = useResource(() => listAllBookings({ status, q, page, limit: 10 }), [status, q, page])
  const { notify } = useToast()
  const confirm = useConfirm()

  return (
    <>
      <PageTitle
        title="All bookings"
        body="Every booking on the platform. Open one to change its status with an audit note."
        actions={
          <Button
            variant="outline"
            onClick={async () => {
              if (!(await confirm({ title: 'Mark past trips as completed?', body: 'Confirmed bookings whose departure date has passed become completed, so travellers can review them.', confirmLabel: 'Mark completed' }))) return
              try {
                const r = await completePastBookings()
                notify(r.count ? `${r.count} bookings marked completed.` : 'No confirmed bookings are past their departure date.', r.count ? 'success' : 'info')
                res.reload()
              } catch (err) {
                notify(err.message, 'error')
              }
            }}
          >
            <CheckCheck className="size-4" /> Complete past trips
          </Button>
        }
      />
      <FilterBar>
        <div className="relative flex-1">
          <label htmlFor="ab-q" className="sr-only">
            Search bookings
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mist" aria-hidden />
          <input id="ab-q" className="field-input pl-10" placeholder="Reference, traveller, package or partner" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
        </div>
        <label htmlFor="ab-status" className="sr-only">
          Status
        </label>
        <select
          id="ab-status"
          className="field-input sm:w-56"
          value={status}
          onChange={(e) => {
            setParams(e.target.value ? { status: e.target.value } : {})
            setPage(1)
          }}
        >
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </select>
      </FilterBar>
      <ResourceView resource={res} isEmpty={(d) => !d.items.length} empty={<Empty icon={Ticket} title="No bookings match" body="Try another status or search." />}>
        {(d) => (
          <>
            <DataTable
              caption="Bookings"
              rows={d.items}
              columns={[
                {
                  key: 'ref',
                  label: 'Reference',
                  render: (b) => (
                    <Link to={`/admin/bookings/${b._id}`} className="font-medium hover:text-gold-700">
                      {b.reference}
                      <span className="block text-xs font-normal text-mist">{formatDate(b.createdAt)}</span>
                    </Link>
                  ),
                },
                { key: 'trav', label: 'Traveller', render: (b) => b.travellerInfo?.name },
                {
                  key: 'pkg',
                  label: 'Package',
                  render: (b) => (
                    <span>
                      {b.packageInfo.title}
                      <span className="block text-xs text-mist">
                        {b.partnerInfo.name} · {formatDate(b.departureDate)}
                      </span>
                    </span>
                  ),
                },
                { key: 'total', label: 'Total', align: 'right', render: (b) => formatPrice(b.totalAmount) },
                { key: 'pay', label: 'Payment', render: (b) => <StatusBadge status={b.payment?.status || 'unpaid'} /> },
                { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.status} /> },
                {
                  key: 'open',
                  label: '',
                  align: 'right',
                  render: (b) => (
                    <Button size="sm" variant="outline" to={`/admin/bookings/${b._id}`}>
                      Manage
                    </Button>
                  ),
                },
              ]}
            />
            <Pagination page={d.page} pageCount={d.totalPages} onChange={setPage} />
          </>
        )}
      </ResourceView>
    </>
  )
}
