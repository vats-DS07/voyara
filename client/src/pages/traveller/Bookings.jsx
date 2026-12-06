import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Ticket, CalendarDays, Users } from 'lucide-react'
import { PageTitle, Tabs, ResourceView, Empty, StatusBadge } from '../../components/dashboard/kit'
import Pagination from '../../components/ui/Pagination'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { listMyBookings } from '../../services/bookingService'
import { photo, formatDate, formatPrice } from '../../lib/format'

const TABS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'pending_payment', label: 'Awaiting payment' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

export default function Bookings() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const res = useResource(() => listMyBookings({ status, page, limit: 8 }), [status, page])

  return (
    <>
      <PageTitle
        title="My bookings"
        body="Track each booking from request to completion. Payments in Voyara are demo payments."
        actions={<Button to="/packages" variant="outline">Browse packages</Button>}
      />
      <Tabs
        label="Booking status"
        value={status}
        onChange={(v) => {
          setStatus(v)
          setPage(1)
        }}
        tabs={TABS}
      />
      <div className="mt-6">
        <ResourceView
          resource={res}
          isEmpty={(d) => !d.items.length}
          empty={<Empty icon={Ticket} title="No bookings here" body={status ? 'Nothing in this status right now.' : 'Choose a package and a departure to make your first booking.'} action={!status && <Button to="/packages">Browse packages</Button>} />}
        >
          {(d) => (
            <>
              <ul className="space-y-3">
                {d.items.map((b) => (
                  <li key={b._id}>
                    <Link to={`/traveller/bookings/${b._id}`} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-ivory-200 bg-white p-4 transition-shadow hover:shadow-soft sm:flex-row sm:items-center">
                      <img src={photo(b.packageInfo.image, 300)} alt="" className="h-36 w-full shrink-0 rounded-lg object-cover sm:h-20 sm:w-28" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={b.status} />
                          <span className="text-xs font-medium tracking-wide text-mist">{b.reference}</span>
                        </div>
                        <p className="mt-1 font-display text-lg font-semibold">{b.packageInfo.title}</p>
                        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-graphite">
                          <span className="flex items-center gap-1.5">
                            <CalendarDays className="size-4 text-teal-500" aria-hidden /> {formatDate(b.departureDate)}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Users className="size-4 text-teal-500" aria-hidden /> {b.travellersCount} travellers
                          </span>
                          <span>{b.partnerInfo.name}</span>
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-4 sm:block sm:text-right">
                        <p className="font-display text-lg font-bold">{formatPrice(b.totalAmount)}</p>
                        {b.status === 'pending_payment' && <span className="text-sm font-medium text-warning-500">Pay to send request</span>}
                        {b.status === 'completed' && !b.review && <span className="text-sm font-medium text-teal-600">Ready to review</span>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
              <Pagination page={d.page} pageCount={d.totalPages} onChange={setPage} />
            </>
          )}
        </ResourceView>
      </div>
    </>
  )
}
