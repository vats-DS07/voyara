import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, Check, EyeOff } from 'lucide-react'
import { PageTitle, Tabs, ResourceView, Empty, StatusBadge, Stars } from '../../components/dashboard/kit'
import Pagination from '../../components/ui/Pagination'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { listAllReviews, moderateReview } from '../../services/reviewService'
import { formatDate } from '../../lib/format'

export default function AdminReviews() {
  const [status, setStatus] = useState('pending')
  const [page, setPage] = useState(1)
  const res = useResource(() => listAllReviews({ status, page, limit: 6 }), [status, page])
  const pendingCount = useResource(() => listAllReviews({ status: 'pending', limit: 1 }), [])
  const { notify } = useToast()
  const confirm = useConfirm()

  const act = async (r, next) => {
    try {
      await moderateReview(r._id, next)
      notify(next === 'approved' ? 'Review published.' : 'Review hidden from the public site.', 'success')
      res.reload()
      pendingCount.reload()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  return (
    <>
      <PageTitle title="Review moderation" body="Approve reviews that follow the guidelines. Hidden reviews stay visible to their author but not to the public." />
      <Tabs
        label="Review status"
        value={status}
        onChange={(v) => {
          setStatus(v)
          setPage(1)
        }}
        tabs={[
          { value: 'pending', label: 'Pending', count: pendingCount.data?.total },
          { value: 'approved', label: 'Approved' },
          { value: 'hidden', label: 'Hidden' },
          { value: '', label: 'All' },
        ]}
      />
      <div className="mt-6">
        <ResourceView resource={res} isEmpty={(d) => !d.items.length} empty={<Empty icon={ShieldCheck} title={status === 'pending' ? 'Nothing to moderate' : 'No reviews here'} body="New traveller reviews arrive here as pending." />}>
          {(d) => (
            <>
              <ul className="space-y-4">
                {d.items.map((r) => (
                  <li key={r._id} className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Stars value={r.rating} />
                        <StatusBadge status={r.status} />
                      </div>
                      <time className="text-sm text-mist">{formatDate(r.createdAt)}</time>
                    </div>
                    <p className="mt-3 font-display text-lg font-semibold">{r.title || 'Untitled review'}</p>
                    <p className="text-body mt-1">{r.comment}</p>
                    <p className="mt-2 text-sm text-mist">
                      {r.authorName} on{' '}
                      <Link to={`/packages/${r.packageSlug}`} className="font-medium text-navy-900 hover:text-gold-700">
                        {r.packageTitle}
                      </Link>
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {r.status !== 'approved' && (
                        <Button size="sm" onClick={() => act(r, 'approved')}>
                          <Check className="size-4" /> Approve
                        </Button>
                      )}
                      {r.status !== 'hidden' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            if (await confirm({ title: 'Hide this review?', body: 'It will be removed from the package page and from the rating average.', confirmLabel: 'Hide review', tone: 'danger' })) act(r, 'hidden')
                          }}
                        >
                          <EyeOff className="size-4" /> Hide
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
