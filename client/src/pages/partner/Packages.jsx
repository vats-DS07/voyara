import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Package, Pencil, CalendarClock, Send, Archive, ExternalLink, Search } from 'lucide-react'
import { PageTitle, Tabs, ResourceView, Empty, StatusBadge, FilterBar } from '../../components/dashboard/kit'
import Pagination from '../../components/ui/Pagination'
import Button from '../../components/ui/Button'
import { Rating } from '../../components/ui'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { listMyPackages, submitPackage, archivePackage } from '../../services/partnerService'
import { photo, formatPrice } from '../../lib/format'

const TABS = [
  { value: '', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'pending_review', label: 'In review' },
  { value: 'draft', label: 'Drafts' },
  { value: 'rejected', label: 'Needs changes' },
  { value: 'archived', label: 'Archived' },
]

export default function PartnerPackages() {
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const res = useResource(() => listMyPackages({ status, q, page, limit: 8 }), [status, q, page])
  const { notify } = useToast()
  const confirm = useConfirm()

  const act = async (fn, msg) => {
    try {
      await fn()
      notify(msg, 'success')
      res.reload()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  return (
    <>
      <PageTitle
        title="Packages"
        body="Create trips, send them for review and keep them up to date. Only published packages are visible to travellers."
        actions={
          <Button to="/partner/packages/new">
            <Plus className="size-4" /> New package
          </Button>
        }
      />
      <Tabs
        label="Package status"
        value={status}
        onChange={(v) => {
          setStatus(v)
          setPage(1)
        }}
        tabs={TABS}
      />
      <div className="mt-5">
        <FilterBar>
          <div className="relative flex-1">
            <label htmlFor="pkg-q" className="sr-only">
              Search packages
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mist" aria-hidden />
            <input
              id="pkg-q"
              className="field-input pl-10"
              placeholder="Search your packages"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
            />
          </div>
        </FilterBar>
        <ResourceView
          resource={res}
          isEmpty={(d) => !d.items.length}
          empty={<Empty icon={Package} title="No packages here" body={status || q ? 'Nothing matches this filter.' : 'Create your first package and add departure dates.'} action={!status && !q && <Button to="/partner/packages/new">Create a package</Button>} />}
        >
          {(d) => (
            <>
              <ul className="space-y-3">
                {d.items.map((p) => (
                  <li key={p._id} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-ivory-200 bg-white p-4 lg:flex-row lg:items-center">
                    <img src={photo(p.images[0], 300)} alt="" className="h-36 w-full shrink-0 rounded-lg object-cover lg:h-20 lg:w-28" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={p.status} />
                        {p.featured && <span className="rounded-full bg-gold-100 px-2 py-0.5 text-xs text-gold-700">Featured</span>}
                        {p.pendingRequests > 0 && (
                          <Link to={`/partner/bookings?packageId=${p._id}`} className="rounded-full bg-navy-900 px-2 py-0.5 text-xs text-ivory-50">
                            {p.pendingRequests} new {p.pendingRequests === 1 ? 'request' : 'requests'}
                          </Link>
                        )}
                      </div>
                      <p className="mt-1 font-display text-lg font-semibold">{p.title}</p>
                      <p className="text-sm text-graphite">
                        {p.destination?.name} · {p.durationDays} days · {formatPrice(p.pricePerPerson)} pp · {p.openDepartures} open {p.openDepartures === 1 ? 'departure' : 'departures'}
                      </p>
                      {p.status === 'rejected' && p.moderationNote && <p className="mt-1 text-sm text-danger-500">Voyara: {p.moderationNote}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
                      <Rating value={p.rating} count={p.reviewCount} className="mr-2" />
                      {p.status !== 'archived' && (
                        <Button size="sm" variant="outline" to={`/partner/packages/${p._id}/edit`}>
                          <Pencil className="size-4" /> Edit
                        </Button>
                      )}
                      <Button size="sm" variant="outline" to={`/partner/availability?package=${p._id}`}>
                        <CalendarClock className="size-4" /> Dates
                      </Button>
                      {['draft', 'rejected'].includes(p.status) && (
                        <Button
                          size="sm"
                          onClick={async () => {
                            if (await confirm({ title: `Submit “${p.title}” for review?`, body: 'Voyara checks new packages before they go live. You can keep editing while it is in review.', confirmLabel: 'Submit for review' }))
                              act(() => submitPackage(p._id), 'Submitted for review.')
                          }}
                        >
                          <Send className="size-4" /> Submit
                        </Button>
                      )}
                      {p.status === 'published' && (
                        <Button size="sm" variant="ghost" to={`/packages/${p.slug}`} aria-label={`View ${p.title} on the site`}>
                          <ExternalLink className="size-4" />
                        </Button>
                      )}
                      {p.status !== 'archived' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Archive ${p.title}`}
                          onClick={async () => {
                            if (await confirm({ title: `Archive “${p.title}”?`, body: 'Archived packages are hidden from travellers and cannot be edited. Past bookings stay intact.', confirmLabel: 'Archive package', tone: 'danger' }))
                              act(() => archivePackage(p._id), 'Package archived.')
                          }}
                        >
                          <Archive className="size-4" />
                        </Button>
                      )}
                    </div>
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
