import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Star, PenLine, MessageSquareReply } from 'lucide-react'
import { PageTitle, Tabs, ResourceView, Empty, StatusBadge, Stars, StarInput } from '../../components/dashboard/kit'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import { TextField, TextAreaField, FormError, FieldShell } from '../../components/ui/form'
import useForm from '../../hooks/useForm'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { listReviewableBookings, listMyReviews, createReview, updateMyReview } from '../../services/reviewService'
import { photo, formatDate } from '../../lib/format'

export default function Reviews() {
  const [params, setParams] = useSearchParams()
  const eligible = useResource(() => listReviewableBookings(), [])
  const mine = useResource(() => listMyReviews(), [])
  const [tab, setTab] = useState(params.get('booking') ? 'todo' : eligible.data?.length === 0 ? 'mine' : 'todo')
  const [writing, setWriting] = useState(null) // { booking } | { review }
  const { notify } = useToast()
  const form = useForm({ rating: 0, title: '', comment: '' })
  const [busy, setBusy] = useState(false)

  // Open the form straight away when arriving from a booking page.
  const preselect = params.get('booking')
  useEffect(() => {
    if (!preselect || !eligible.data) return
    const b = eligible.data.find((x) => x._id === preselect)
    setParams({}, { replace: true })
    if (b) {
      form.reset({ rating: 0, title: '', comment: '' })
      setWriting({ booking: b })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselect, eligible.data])

  const openNew = (booking) => {
    form.reset({ rating: 0, title: '', comment: '' })
    setWriting({ booking })
  }
  const openEdit = (review) => {
    form.reset({ rating: review.rating, title: review.title || '', comment: review.comment })
    setWriting({ review })
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (writing.review) await updateMyReview(writing.review._id, form.values)
      else await createReview({ ...form.values, bookingId: writing.booking._id })
      notify(writing.review ? 'Review updated.' : 'Thanks! Your review will appear once Voyara approves it.', 'success')
      setWriting(null)
      setTab('mine')
      eligible.reload()
      mine.reload()
    } catch (err) {
      form.applyError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageTitle title="Reviews & ratings" body="Review trips you have completed. Reviews are checked by Voyara before they go live." />
      <Tabs
        label="Reviews"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'todo', label: 'Waiting for your review', count: eligible.data?.length },
          { value: 'mine', label: 'Your reviews', count: mine.data?.length },
        ]}
      />
      <div className="mt-6">
        {tab === 'todo' ? (
          <ResourceView resource={eligible} isEmpty={(d) => !d.length} empty={<Empty icon={Star} title="Nothing to review" body="Completed trips you have not reviewed appear here." />}>
            {(list) => (
              <ul className="grid gap-4 md:grid-cols-2">
                {list.map((b) => (
                  <li key={b._id} className="flex gap-4 rounded-[var(--radius-card)] border border-ivory-200 bg-white p-4">
                    <img src={photo(b.packageInfo.image, 240)} alt="" className="size-20 shrink-0 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-semibold">{b.packageInfo.title}</p>
                      <p className="text-sm text-mist">
                        Travelled {formatDate(b.departureDate)} · {b.partnerInfo.name}
                      </p>
                      <Button size="sm" className="mt-3" onClick={() => openNew(b)}>
                        <PenLine className="size-4" /> Write a review
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ResourceView>
        ) : (
          <ResourceView resource={mine} isEmpty={(d) => !d.length} empty={<Empty icon={Star} title="No reviews yet" body="After a trip is completed you can rate it here." />}>
            {(list) => (
              <ul className="space-y-4">
                {list.map((r) => (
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
                      on{' '}
                      <Link to={`/packages/${r.packageSlug}`} className="font-medium text-navy-900 hover:text-gold-700">
                        {r.packageTitle}
                      </Link>
                    </p>
                    {r.partnerReply && (
                      <p className="mt-3 flex gap-2 rounded-lg bg-ivory-50 p-3 text-sm text-graphite">
                        <MessageSquareReply className="size-4 shrink-0 text-teal-500" aria-hidden /> <span><strong>Partner reply:</strong> {r.partnerReply}</span>
                      </p>
                    )}
                    {r.status === 'pending' && (
                      <Button size="sm" variant="outline" className="mt-4" onClick={() => openEdit(r)}>
                        <PenLine className="size-4" /> Edit while pending
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </ResourceView>
        )}
      </div>

      <Modal
        open={Boolean(writing)}
        onClose={() => setWriting(null)}
        title={writing?.review ? 'Edit your review' : `Review ${writing?.booking?.packageInfo.title || ''}`}
        description="Honest, specific reviews help other travellers choose."
        footer={
          <>
            <Button variant="outline" onClick={() => setWriting(null)}>
              Cancel
            </Button>
            <Button type="submit" form="review-form" loading={busy}>
              {writing?.review ? 'Save review' : 'Submit review'}
            </Button>
          </>
        }
      >
        <form id="review-form" onSubmit={submit} noValidate className="space-y-4">
          <FormError message={form.formError} />
          <FieldShell id="f-rating" label="Your rating" error={form.errors.rating}>
            <StarInput id="f-rating" value={Number(form.values.rating)} onChange={(n) => form.setValue('rating', n)} invalid={Boolean(form.errors.rating)} />
          </FieldShell>
          <TextField form={form} name="title" label="Headline" optional maxLength={80} placeholder="The balloon flight was the highlight" />
          <TextAreaField form={form} name="comment" label="Your review" rows={5} maxLength={1000} hint={`${form.values.comment.trim().length} / 1000 characters (at least 20)`} />
        </form>
      </Modal>
    </>
  )
}
