import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Package, Search, Eye, CheckCircle2, XCircle, Star, Archive } from 'lucide-react'
import { PageTitle, Tabs, ResourceView, Empty, StatusBadge, DataTable, FilterBar, DetailList } from '../../components/dashboard/kit'
import Pagination from '../../components/ui/Pagination'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { FieldShell } from '../../components/ui/form'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { adminListPackages, setPackageStatus, setPackageFeatured } from '../../services/adminService'
import { photo, formatPrice, formatDate } from '../../lib/format'

export default function AdminPackages() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const res = useResource(() => adminListPackages({ status, q, page, limit: 10 }), [status, q, page])
  const pending = useResource(() => adminListPackages({ status: 'pending_review', limit: 1 }), [])
  const [viewing, setViewing] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState('')
  const { notify } = useToast()
  const confirm = useConfirm()

  const act = async (fn, msg) => {
    try {
      await fn()
      notify(msg, 'success')
      res.reload()
      pending.reload()
      return true
    } catch (err) {
      notify(err.message, 'error')
      return false
    }
  }

  const publish = async (p) => {
    if (await confirm({ title: `Publish “${p.title}”?`, body: `It goes live for travellers immediately and ${p.partner.name} is notified.`, confirmLabel: 'Publish package' })) {
      if (await act(() => setPackageStatus(p._id, 'published'), `${p.title} is live.`)) setViewing(null)
    }
  }

  return (
    <>
      <PageTitle title="Packages" body="Review partner submissions before they go live, feature the best and archive what should no longer be sold." />
      <Tabs
        label="Package status"
        value={status}
        onChange={(v) => {
          setParams(v ? { status: v } : {})
          setPage(1)
        }}
        tabs={[
          { value: '', label: 'All' },
          { value: 'pending_review', label: 'Waiting for review', count: pending.data?.total },
          { value: 'published', label: 'Published' },
          { value: 'rejected', label: 'Rejected' },
          { value: 'draft', label: 'Drafts' },
          { value: 'archived', label: 'Archived' },
        ]}
      />
      <div className="mt-5">
        <FilterBar>
          <div className="relative flex-1">
            <label htmlFor="ap-q" className="sr-only">
              Search packages
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mist" aria-hidden />
            <input id="ap-q" className="field-input pl-10" placeholder="Title, partner or destination" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
          </div>
        </FilterBar>
        <ResourceView resource={res} isEmpty={(d) => !d.items.length} empty={<Empty icon={Package} title="No packages here" body="Nothing matches this filter." />}>
          {(d) => (
            <>
              <DataTable
                caption="Packages"
                rows={d.items}
                columns={[
                  {
                    key: 'title',
                    label: 'Package',
                    render: (p) => (
                      <span className="flex items-center gap-3">
                        <img src={photo(p.images[0], 120)} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                        <span>
                          <span className="block font-medium">{p.title}</span>
                          <span className="block text-xs text-mist">
                            {p.destination?.name} · {p.partner.name}
                          </span>
                        </span>
                      </span>
                    ),
                  },
                  { key: 'price', label: 'Price pp', align: 'right', render: (p) => formatPrice(p.pricePerPerson) },
                  { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
                  { key: 'feat', label: 'Featured', render: (p) => (p.featured ? <Star className="size-4 fill-gold-500 text-gold-500" aria-label="Featured" /> : <span className="text-mist">—</span>) },
                  {
                    key: 'actions',
                    label: 'Actions',
                    align: 'right',
                    render: (p) => (
                      <span className="inline-flex flex-wrap justify-end gap-1">
                        <Button size="sm" variant="outline" onClick={() => setViewing(p)}>
                          <Eye className="size-4" /> Review
                        </Button>
                        {p.status === 'published' && (
                          <Button size="sm" variant="ghost" onClick={() => act(() => setPackageFeatured(p._id, !p.featured), p.featured ? 'Removed from featured.' : 'Featured on the home page.')} aria-label={p.featured ? `Unfeature ${p.title}` : `Feature ${p.title}`}>
                            <Star className={`size-4 ${p.featured ? 'fill-gold-500 text-gold-500' : ''}`} />
                          </Button>
                        )}
                        {p.status !== 'archived' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Archive ${p.title}`}
                            onClick={async () => {
                              if (await confirm({ title: `Archive “${p.title}”?`, body: 'It will be hidden from travellers. The partner is notified. Existing bookings are kept.', confirmLabel: 'Archive', tone: 'danger' }))
                                act(() => setPackageStatus(p._id, 'archived'), 'Package archived.')
                            }}
                          >
                            <Archive className="size-4" />
                          </Button>
                        )}
                      </span>
                    ),
                  },
                ]}
              />
              <Pagination page={d.page} pageCount={d.totalPages} onChange={setPage} />
            </>
          )}
        </ResourceView>
      </div>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.title}
        description={viewing && `${viewing.destination?.name} · by ${viewing.partner.name}${viewing.partner.verified ? ' (verified)' : ' (not verified)'}`}
        size="xl"
        footer={
          viewing && (
            <>
              <Button variant="outline" onClick={() => setViewing(null)}>
                Close
              </Button>
              {viewing.status !== 'rejected' && viewing.status !== 'archived' && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setRejecting(viewing)
                    setNote('')
                    setNoteError('')
                  }}
                >
                  <XCircle className="size-4" /> Request changes
                </Button>
              )}
              {viewing.status !== 'published' && viewing.status !== 'archived' && (
                <Button onClick={() => publish(viewing)}>
                  <CheckCircle2 className="size-4" /> Publish
                </Button>
              )}
            </>
          )
        }
      >
        {viewing && (
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <div className="grid grid-cols-3 gap-2">
                {viewing.images.map((img) => (
                  <img key={img} src={photo(img, 300)} alt="" className="aspect-square rounded-lg object-cover" />
                ))}
              </div>
              <div className="mt-4">
                <DetailList
                  items={[
                    ['Status', <StatusBadge key="s" status={viewing.status} />],
                    ['Price per person', formatPrice(viewing.pricePerPerson)],
                    ['Length', `${viewing.durationDays} days`],
                    ['Group size', `Up to ${viewing.maxGroupSize}`],
                    ['Open departures', viewing.departures.filter((x) => x.isOpen).map((x) => formatDate(x.startDate, { year: undefined })).join(', ') || 'None'],
                  ]}
                />
              </div>
              <p className="mt-4 rounded-lg bg-teal-50 p-3 text-sm text-teal-700">{viewing.cancellationPolicy}</p>
            </div>
            <div className="space-y-4 text-[15px]">
              <p className="text-graphite">{viewing.summary}</p>
              <div>
                <p className="font-semibold">Included</p>
                <ul className="mt-1 list-disc pl-5 text-graphite">
                  {viewing.inclusions.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold">Day by day</p>
                <ol className="mt-1 space-y-1 text-graphite">
                  {viewing.itinerary.map((d) => (
                    <li key={d.day}>
                      <span className="font-medium text-navy-900">Day {d.day}:</span> {d.title}
                      {d.description && ` — ${d.description}`}
                    </li>
                  ))}
                </ol>
              </div>
              {viewing.moderationNote && <p className="rounded-lg bg-danger-50 p-3 text-sm text-danger-500">Last note to partner: {viewing.moderationNote}</p>}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title="Request changes"
        description="The package is marked rejected and the partner sees your note. They can edit and resubmit."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (note.trim().length < 10) return setNoteError('Enter at least 10 characters.')
                if (await act(() => setPackageStatus(rejecting._id, 'rejected', note), 'Sent back to the partner with your note.')) {
                  setRejecting(null)
                  setViewing(null)
                }
              }}
            >
              Send back to partner
            </Button>
          </>
        }
      >
        <FieldShell id="mod-note" label="What should the partner change?" error={noteError}>
          <textarea id="mod-note" rows={4} className="field-input" value={note} onChange={(e) => (setNote(e.target.value), setNoteError(''))} aria-invalid={noteError ? true : undefined} aria-describedby={noteError ? 'mod-note-error' : undefined} />
        </FieldShell>
      </Modal>
    </>
  )
}
