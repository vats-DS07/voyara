import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Download, CreditCard, XCircle, Star, Check, X, ShieldCheck, AlertTriangle, CalendarDays, Map } from 'lucide-react'
import { PageTitle, Panel, StatusBadge, DetailList, LoadingState, ErrorState, statusLabel } from '../../components/dashboard/kit'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { FieldShell, FormError } from '../../components/ui/form'
import useResource from '../../hooks/useResource'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import {
  getBooking, cancelUnpaidBooking, requestCancellation, confirmBooking, rejectBooking, decideCancellation, adminSetBookingStatus, ADMIN_TRANSITIONS,
} from '../../services/bookingService'
import { downloadReceiptPdf } from '../../lib/pdf'
import { createTripFromBooking } from '../../services/tripService'
import { photo, formatDate, formatPrice } from '../../lib/format'

const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function BookingDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const res = useResource(() => getBooking(id), [id])
  const back = { traveller: ['/traveller/bookings', 'My bookings'], partner: ['/partner/bookings', 'Booking requests'], admin: ['/admin/bookings', 'All bookings'] }[user.role]

  if (res.loading) return <LoadingState />
  if (res.error && !res.data) return <ErrorState error={res.error} onRetry={res.reload} />
  const b = res.data

  return (
    <>
      <PageTitle back={{ to: back[0], label: back[1] }} title={b.packageInfo?.title || 'Booking'} body={`Reference ${b.reference} · booked ${formatDate(b.createdAt)}`} actions={<StatusBadge status={b.status} className="text-sm" />} />

      {params.get('confirmed') && b.status === 'requested' && (
        <div className="mb-6 flex gap-4 rounded-[var(--radius-card)] border border-teal-100 bg-teal-50 p-5" role="status">
          <CheckCircle2 className="size-7 shrink-0 text-teal-600" aria-hidden />
          <div>
            <p className="font-display text-lg font-semibold text-teal-700">Booking request sent</p>
            <p className="mt-1 text-[15px] text-teal-700">
              Your demo payment succeeded and <strong>{b.partnerInfo.name}</strong> has your request. Keep your reference <strong>{b.reference}</strong>. You will get a notification when they confirm.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel padded={false}>
            <div className="flex flex-col gap-4 p-5 sm:flex-row">
              {b.packageInfo && <img src={photo(b.packageInfo.image, 400)} alt="" className="h-40 w-full rounded-lg object-cover sm:h-28 sm:w-40" />}
              <div className="min-w-0">
                <p className="text-sm text-mist">
                  {b.packageInfo?.destinationName} · {b.packageInfo?.durationDays} days · by {b.partnerInfo.name}
                </p>
                <p className="font-display text-xl font-semibold">{b.packageInfo?.title}</p>
                <p className="mt-2 flex items-center gap-2 text-[15px] text-graphite">
                  <CalendarDays className="size-4 text-teal-500" aria-hidden />
                  Departs {formatDate(b.departureDate, { weekday: 'short' })}
                  {b.daysUntilDeparture > 0 && ` · in ${b.daysUntilDeparture} days`}
                </p>
                {b.packageInfo && (
                  <Link to={`/packages/${b.packageInfo.slug}`} className="mt-2 inline-block text-sm font-medium text-teal-600 hover:text-teal-700">
                    View package
                  </Link>
                )}
              </div>
            </div>
          </Panel>

          <Panel title="Travellers">
            <ol className="divide-y divide-ivory-200">
              {b.travellerDetails.map((t, i) => (
                <li key={i} className="flex justify-between py-2.5 text-[15px]">
                  <span>
                    {i + 1}. {t.fullName}
                  </span>
                  <span className="text-graphite">Age {t.age}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 border-t border-ivory-200 pt-4">
              <DetailList
                items={[
                  ['Booked by', b.travellerInfo?.name],
                  ['Contact email', b.contact.email],
                  ['Contact phone', b.contact.phone],
                ]}
              />
            </div>
          </Panel>

          <Panel title="Status history">
            <ol className="relative space-y-4 border-l border-ivory-300 pl-6">
              {b.statusHistory.map((h, i) => (
                <li key={i} className="relative">
                  <span className={`absolute top-1 -left-[29px] size-3 rounded-full border-2 border-white ${i === b.statusHistory.length - 1 ? 'bg-gold-500' : 'bg-ivory-300'}`} aria-hidden />
                  <p className="font-medium">{statusLabel(h.status)}</p>
                  <p className="text-sm text-mist">{when(h.at)}</p>
                </li>
              ))}
            </ol>
            {b.partnerNote && <Note tone="danger" title="Partner's note">{b.partnerNote}</Note>}
            {b.adminNote && <Note title="Note from Voyara">{b.adminNote}</Note>}
            {b.cancellation && (
              <Note title={b.cancellation.approved === false ? 'Cancellation declined' : 'Cancellation request'}>
                “{b.cancellation.reason}” · Refund under policy: {b.cancellation.refundPercent}%
              </Note>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Payment">
            <DetailList
              items={[
                [`${formatPrice(b.pricePerPerson)} × ${b.travellersCount}`, formatPrice(b.totalAmount)],
                ['Taxes and fees', 'Included'],
                ['Total', <span key="t" className="font-display text-lg font-bold">{formatPrice(b.totalAmount)}</span>],
                ['Method', 'Mock payment (demo)'],
                ['Status', <StatusBadge key="s" status={b.payment?.status || 'unpaid'} />],
                b.payment?.transactionId && ['Demo transaction', b.payment.transactionId],
                b.payment?.refundAmount ? ['Demo refund', formatPrice(b.payment.refundAmount)] : null,
              ]}
            />
            {b.payment?.status !== 'unpaid' && (
              <Button
                variant="outline"
                size="sm"
                className="mt-4 w-full"
                onClick={async () => {
                  await downloadReceiptPdf(b)
                }}
              >
                <Download className="size-4" /> Download receipt (PDF)
              </Button>
            )}
          </Panel>

          <Panel title="Cancellation policy">
            <p className="text-sm leading-6 text-graphite">{b.packageInfo?.cancellationPolicy}</p>
          </Panel>

          {user.role === 'traveller' && <TravellerActions b={b} reload={res.reload} />}
          {user.role === 'partner' && <PartnerActions b={b} reload={res.reload} />}
          {user.role === 'admin' && <AdminActions b={b} reload={res.reload} />}
        </div>
      </div>
    </>
  )
}

function Note({ title, children, tone }) {
  return (
    <div className={`mt-5 rounded-lg p-4 text-sm ${tone === 'danger' ? 'bg-danger-50 text-danger-500' : 'bg-ivory-100 text-graphite'}`}>
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{children}</p>
    </div>
  )
}

function useAction(reload) {
  const { notify } = useToast()
  const [busy, setBusy] = useState(false)
  const run = async (fn, message) => {
    setBusy(true)
    try {
      await fn()
      notify(message, 'success')
      reload()
      return true
    } catch (err) {
      notify(err.message, 'error')
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}

function ReasonModal({ open, onClose, title, description, label, confirmLabel, tone, onSubmit, min = 10 }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (text.trim().length < min) return setError(`Enter at least ${min} characters.`)
    setBusy(true)
    const ok = await onSubmit(text)
    setBusy(false)
    if (ok) {
      setText('')
      onClose()
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="reason-form" variant={tone === 'danger' ? 'danger' : 'primary'} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form id="reason-form" onSubmit={submit} noValidate>
        <FieldShell id="reason" label={label} error={error} hint={`${text.trim().length} / ${min} characters minimum`}>
          <textarea
            id="reason"
            rows={4}
            className="field-input"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setError('')
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'reason-error' : undefined}
          />
        </FieldShell>
      </form>
    </Modal>
  )
}

function TravellerActions({ b, reload }) {
  const navigate = useNavigate()
  const { notify } = useToast()
  const confirm = useConfirm()
  const { busy, run } = useAction(reload)
  const [cancelOpen, setCancelOpen] = useState(false)
  const canRequestCancel = ['requested', 'confirmed'].includes(b.status) && b.daysUntilDeparture > 0

  return (
    <Panel title="What you can do">
      <div className="space-y-3">
        {b.status === 'pending_payment' && (
          <>
            <p className="flex gap-2 text-sm text-warning-500">
              <AlertTriangle className="size-4 shrink-0" aria-hidden /> Seats are not held until the demo payment succeeds.
            </p>
            <Button className="w-full" onClick={() => navigate(`/traveller/bookings/${b._id}/pay`)}>
              <CreditCard className="size-4" /> Continue to demo payment
            </Button>
            <Button
              variant="outline"
              className="w-full"
              loading={busy}
              onClick={async () => {
                if (await confirm({ title: 'Cancel this booking?', body: 'Nothing has been paid. The booking will be closed and you can start a new one any time.', confirmLabel: 'Cancel booking', tone: 'danger' }))
                  run(() => cancelUnpaidBooking(b._id), 'Booking cancelled.')
              }}
            >
              <XCircle className="size-4" /> Cancel booking
            </Button>
          </>
        )}
        {canRequestCancel && (
          <>
            <p className="text-sm text-graphite">
              Cancelling today ({b.daysUntilDeparture} days before departure) qualifies for a <strong>{b.refundPercentNow}% demo refund</strong> under this package's policy. The partner reviews each request.
            </p>
            <Button variant="outline" className="w-full" onClick={() => setCancelOpen(true)}>
              <XCircle className="size-4" /> Request cancellation
            </Button>
          </>
        )}
        {b.status === 'cancellation_requested' && <p className="text-sm text-graphite">Your cancellation request is with {b.partnerInfo.name}. You will be notified of their decision.</p>}
        {b.status === 'completed' &&
          (b.review ? (
            <p className="flex items-center gap-2 text-sm text-graphite">
              <Star className="size-4 fill-gold-500 text-gold-500" aria-hidden /> You rated this trip {b.review.rating}/5 ({statusLabel(b.review.status).toLowerCase()}).
            </p>
          ) : (
            <Button className="w-full" to={`/traveller/reviews?booking=${b._id}`}>
              <Star className="size-4" /> Review this trip
            </Button>
          ))}
        {['cancelled', 'rejected'].includes(b.status) && (
          <Button variant="outline" className="w-full" to={b.packageInfo ? `/packages/${b.packageInfo.slug}` : '/packages'}>
            Book another departure
          </Button>
        )}
        {b.status === 'requested' && <p className="text-sm text-graphite">Waiting for {b.partnerInfo.name} to confirm. Seats are held for you.</p>}
        {['requested', 'confirmed', 'completed'].includes(b.status) &&
          (b.tripId ? (
            <Button variant="outline" className="w-full" to={`/traveller/trips/${b.tripId}`}>
              <Map className="size-4" /> Open trip itinerary
            </Button>
          ) : (
            <Button
              variant="outline"
              className="w-full"
              loading={busy}
              onClick={async () => {
                try {
                  const trip = await createTripFromBooking(b._id)
                  notify('Trip plan created from your booking. Adjust each day as you like.', 'success')
                  navigate(`/traveller/trips/${trip._id}`)
                } catch (err) {
                  notify(err.message, 'error')
                }
              }}
            >
              <Map className="size-4" /> Turn into a trip plan
            </Button>
          ))}
      </div>
      <ReasonModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Request cancellation"
        description={`Refund under the policy today: ${b.refundPercentNow}% of ${formatPrice(b.totalAmount)} (demo).`}
        label="Why are you cancelling?"
        confirmLabel="Send request"
        tone="danger"
        onSubmit={(reason) => run(() => requestCancellation(b._id, reason), 'Cancellation request sent to the partner.')}
      />
    </Panel>
  )
}

function PartnerActions({ b, reload }) {
  const confirm = useConfirm()
  const { busy, run } = useAction(reload)
  const [rejectOpen, setRejectOpen] = useState(false)
  return (
    <Panel title="Your decision">
      {b.status === 'requested' && (
        <div className="space-y-3">
          <p className="text-sm text-graphite">
            {b.travellersCount} seats are held on this departure ({b.seatsLeftOnDeparture} still free). Confirm if you can run the trip for this group.
          </p>
          <Button
            className="w-full"
            loading={busy}
            onClick={async () => {
              if (await confirm({ title: `Confirm ${b.reference}?`, body: `${b.travellerInfo?.name} will be told the trip is confirmed for ${formatDate(b.departureDate)}.`, confirmLabel: 'Confirm booking' }))
                run(() => confirmBooking(b._id), 'Booking confirmed. The traveller has been notified.')
            }}
          >
            <Check className="size-4" /> Confirm booking
          </Button>
          <Button variant="outline" className="w-full" onClick={() => setRejectOpen(true)}>
            <X className="size-4" /> Reject booking
          </Button>
        </div>
      )}
      {b.status === 'cancellation_requested' && (
        <div className="space-y-3">
          <p className="text-sm text-graphite">
            The traveller asked to cancel. Approving releases {b.travellersCount} seats and issues a {b.cancellation?.refundPercent}% demo refund.
          </p>
          <Button
            className="w-full"
            loading={busy}
            onClick={async () => {
              if (await confirm({ title: 'Approve cancellation?', body: `The booking will be cancelled and ${b.cancellation?.refundPercent}% refunded (demo).`, confirmLabel: 'Approve cancellation', tone: 'danger' }))
                run(() => decideCancellation(b._id, true), 'Cancellation approved.')
            }}
          >
            Approve cancellation
          </Button>
          <Button
            variant="outline"
            className="w-full"
            loading={busy}
            onClick={async () => {
              if (await confirm({ title: 'Decline cancellation?', body: 'The booking stays confirmed and the traveller is notified.', confirmLabel: 'Decline request' }))
                run(() => decideCancellation(b._id, false), 'Cancellation declined. Booking stays confirmed.')
            }}
          >
            Decline request
          </Button>
        </div>
      )}
      {!['requested', 'cancellation_requested'].includes(b.status) && (
        <p className="flex items-start gap-2 text-sm text-graphite">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-500" aria-hidden /> No action needed. This booking is {statusLabel(b.status).toLowerCase()}.
        </p>
      )}
      <ReasonModal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title={`Reject ${b.reference}?`}
        description="The held seats are released and the demo payment is refunded in full. Tell the traveller why."
        label="Reason for the traveller"
        confirmLabel="Reject booking"
        tone="danger"
        onSubmit={(note) => run(() => rejectBooking(b._id, note), 'Booking rejected. The traveller has been notified.')}
      />
    </Panel>
  )
}

function AdminActions({ b, reload }) {
  const options = ADMIN_TRANSITIONS[b.status]
  const [status, setStatus] = useState(options[0] || '')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const { busy, run } = useAction(reload)
  const confirm = useConfirm()
  if (!options.length) {
    return (
      <Panel title="Manage status">
        <p className="text-sm text-graphite">{statusLabel(b.status)} is a final status. No further changes are possible.</p>
      </Panel>
    )
  }
  return (
    <Panel title="Manage status">
      <form
        noValidate
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (note.trim().length < 5) return setError('Add a short note (at least 5 characters).')
          if (await confirm({ title: `Change to “${statusLabel(status)}”?`, body: 'The traveller will be notified with your note.', confirmLabel: 'Change status' })) {
            if (await run(() => adminSetBookingStatus(b._id, status, note), `Booking set to ${statusLabel(status).toLowerCase()}.`)) setNote('')
          }
        }}
      >
        <FormError message={null} />
        <div>
          <label htmlFor="adm-status" className="field-label">
            New status
          </label>
          <select id="adm-status" className="field-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {options.map((o) => (
              <option key={o} value={o}>
                {statusLabel(o)}
              </option>
            ))}
          </select>
        </div>
        <FieldShell id="adm-note" label="Note for the audit trail" error={error}>
          <textarea
            id="adm-note"
            rows={3}
            className="field-input"
            value={note}
            onChange={(e) => {
              setNote(e.target.value)
              setError('')
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'adm-note-error' : undefined}
          />
        </FieldShell>
        <Button type="submit" className="w-full" loading={busy}>
          Update status
        </Button>
      </form>
    </Panel>
  )
}
