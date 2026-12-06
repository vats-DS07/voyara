import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Inbox, Search } from 'lucide-react'
import { PageTitle, Tabs, ResourceView, Empty, StatusBadge, DataTable, FilterBar } from '../../components/dashboard/kit'
import Pagination from '../../components/ui/Pagination'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { listPartnerBookings } from '../../services/bookingService'
import { listMyPackages } from '../../services/partnerService'
import { formatDate, formatPrice } from '../../lib/format'

const TABS = [
  { value: 'requested', label: 'New requests' },
  { value: 'cancellation_requested', label: 'Cancellation requests' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed' },
  { value: '', label: 'All' },
]

/** Partner booking requests. Also reused by admins with `admin` flag off. */
export default function PartnerBookings() {
  const [params, setParams] = useSearchParams()
  const [status, setStatus] = useState(params.get('packageId') ? '' : 'requested')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const packageId = params.get('packageId') || ''
  const res = useResource(() => listPartnerBookings({ status, q, packageId, page, limit: 10 }), [status, q, packageId, page])
  const counts = useResource(() => Promise.all([listPartnerBookings({ status: 'requested', limit: 1 }), listPartnerBookings({ status: 'cancellation_requested', limit: 1 })]), [])
  const packages = useResource(() => listMyPackages({ limit: 100 }), [])

  return (
    <>
      <PageTitle title="Booking requests" body="Confirm or reject new requests and decide on cancellation requests for your packages." />
      <Tabs
        label="Booking status"
        value={status}
        onChange={(v) => {
          setStatus(v)
          setPage(1)
        }}
        tabs={TABS.map((t) => ({ ...t, count: t.value === 'requested' ? counts.data?.[0].total : t.value === 'cancellation_requested' ? counts.data?.[1].total : undefined }))}
      />
      <div className="mt-5">
        <FilterBar>
          <div className="relative flex-1">
            <label htmlFor="pb-q" className="sr-only">
              Search bookings
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mist" aria-hidden />
            <input
              id="pb-q"
              className="field-input pl-10"
              placeholder="Reference, traveller or package"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <label htmlFor="pb-pkg" className="sr-only">
            Package
          </label>
          <select
            id="pb-pkg"
            className="field-input sm:w-64"
            value={packageId}
            onChange={(e) => {
              setParams(e.target.value ? { packageId: e.target.value } : {})
              setPage(1)
            }}
          >
            <option value="">All packages</option>
            {packages.data?.items.map((p) => (
              <option key={p._id} value={p._id}>
                {p.title}
              </option>
            ))}
          </select>
        </FilterBar>
        <ResourceView resource={res} isEmpty={(d) => !d.items.length} empty={<Empty icon={Inbox} title="Nothing here" body="Bookings in this status will appear here." />}>
          {(d) => (
            <>
              <DataTable
                caption="Bookings"
                rows={d.items}
                columns={[
                  {
                    key: 'ref',
                    label: 'Booking',
                    render: (b) => (
                      <Link to={`/partner/bookings/${b._id}`} className="font-medium hover:text-gold-700">
                        {b.reference}
                        <span className="block text-xs font-normal text-mist">{formatDate(b.createdAt)}</span>
                      </Link>
                    ),
                  },
                  { key: 'trav', label: 'Traveller', render: (b) => b.travellerInfo?.name },
                  {
                    key: 'pkg',
                    label: 'Package & departure',
                    render: (b) => (
                      <span>
                        {b.packageInfo.title}
                        <span className="block text-xs text-mist">{formatDate(b.departureDate)}</span>
                      </span>
                    ),
                  },
                  { key: 'n', label: 'Guests', align: 'right', render: (b) => b.travellersCount },
                  { key: 'total', label: 'Total', align: 'right', render: (b) => formatPrice(b.totalAmount) },
                  { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.status} /> },
                  {
                    key: 'open',
                    label: '',
                    align: 'right',
                    render: (b) => (
                      <Button size="sm" variant={['requested', 'cancellation_requested'].includes(b.status) ? 'primary' : 'outline'} to={`/partner/bookings/${b._id}`}>
                        {['requested', 'cancellation_requested'].includes(b.status) ? 'Review' : 'Open'}
                      </Button>
                    ),
                  },
                ]}
              />
              <Pagination page={d.page} pageCount={d.totalPages} onChange={setPage} />
            </>
          )}
        </ResourceView>
      </div>
    </>
  )
}
