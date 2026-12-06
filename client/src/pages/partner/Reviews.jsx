import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Star, MessageSquareReply } from 'lucide-react'
import { PageTitle, Tabs, ResourceView, Empty, Stars } from '../../components/dashboard/kit'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import Pagination from '../../components/ui/Pagination'
import { FieldShell } from '../../components/ui/form'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { listPartnerReviews, replyToReview } from '../../services/reviewService'
import { formatDate } from '../../lib/format'

export default function PartnerReviews() {
  const [tab, setTab] = useState('all')
  const [page, setPage] = useState(1)
  const res = useResource(() => listPartnerReviews({ unanswered: tab === 'unanswered', page, limit: 6 }), [tab, page])
  const [replying, setReplying] = useState(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { notify } = useToast()

  const open = (r) => {
    setReplying(r)
    setText(r.partnerReply || '')
    setError('')
  }
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await replyToReview(replying._id, text)
      notify('Reply published.', 'success')
      setReplying(null)
      res.reload()
    } catch (err) {
      setError(err.errors?.partnerReply || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageTitle title="Reviews" body="Published reviews of your packages. A short, specific reply shows travellers you are listening." />
      <Tabs
        label="Reviews"
        value={tab}
        onChange={(v) => {
          setTab(v)
          setPage(1)
        }}
        tabs={[
          { value: 'all', label: 'All reviews' },
          { value: 'unanswered', label: 'Without a reply' },
        ]}
      />
      <div className="mt-6">
        <ResourceView resource={res} isEmpty={(d) => !d.items.length} empty={<Empty icon={Star} title="No reviews here" body="Reviews appear after travellers complete a trip and Voyara approves the review." />}>
          {(d) => (
            <>
              <ul className="space-y-4">
                {d.items.map((r) => (
                  <li key={r._id} className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Stars value={r.rating} />
                      <time className="text-sm text-mist">{formatDate(r.createdAt)}</time>
                    </div>
                    <p className="mt-3 font-display text-lg font-semibold">{r.title || 'Review'}</p>
                    <p className="text-body mt-1">{r.comment}</p>
                    <p className="mt-2 text-sm text-mist">
                      {r.authorName} on{' '}
                      <Link to={`/packages/${r.packageSlug}`} className="font-medium text-navy-900 hover:text-gold-700">
                        {r.packageTitle}
                      </Link>
                    </p>
                    {r.partnerReply && (
                      <p className="mt-3 rounded-lg bg-ivory-50 p-3 text-sm text-graphite">
                        <strong>Your reply:</strong> {r.partnerReply}
                      </p>
                    )}
                    <Button size="sm" variant="outline" className="mt-4" onClick={() => open(r)}>
                      <MessageSquareReply className="size-4" /> {r.partnerReply ? 'Edit reply' : 'Reply'}
                    </Button>
                  </li>
                ))}
              </ul>
              <Pagination page={d.page} pageCount={d.totalPages} onChange={setPage} />
            </>
          )}
        </ResourceView>
      </div>
      <Modal
        open={Boolean(replying)}
        onClose={() => setReplying(null)}
        title={`Reply to ${replying?.authorName}`}
        description="Replies are public and appear under the review."
        footer={
          <>
            <Button variant="outline" onClick={() => setReplying(null)}>
              Cancel
            </Button>
            <Button type="submit" form="reply-form" loading={busy}>
              Publish reply
            </Button>
          </>
        }
      >
        <form id="reply-form" onSubmit={submit} noValidate>
          <FieldShell id="reply" label="Your reply" error={error} hint={`${text.trim().length} / 500 characters`}>
            <textarea id="reply" rows={4} maxLength={500} className="field-input" value={text} onChange={(e) => (setText(e.target.value), setError(''))} aria-invalid={error ? true : undefined} aria-describedby={error ? 'reply-error' : undefined} />
          </FieldShell>
        </form>
      </Modal>
    </>
  )
}
