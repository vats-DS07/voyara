import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FlaskConical, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'
import { PageTitle, Panel, LoadingState, ErrorState, StatusBadge } from '../../components/dashboard/kit'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { getBooking, payMock } from '../../services/bookingService'
import { CheckoutSteps } from './Checkout'
import { formatDate, formatPrice } from '../../lib/format'

/** Clearly labelled MOCK payment. No card fields exist on purpose. */
export default function Payment() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { notify } = useToast()
  const res = useResource(() => getBooking(id), [id])
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')

  if (res.loading) return <LoadingState />
  if (res.error && !res.data) return <ErrorState error={res.error} onRetry={res.reload} />
  const b = res.data

  const pay = async (outcome) => {
    setBusy(outcome)
    setError('')
    try {
      await payMock(b._id, outcome)
      notify('Demo payment successful. Your request is with the partner.', 'success')
      navigate(`/traveller/bookings/${b._id}?confirmed=1`, { replace: true })
    } catch (err) {
      setError(err.message)
      notify(err.message, 'error', 'Demo payment failed')
      res.reload()
    } finally {
      setBusy(null)
    }
  }

  if (b.status !== 'pending_payment') {
    return (
      <>
        <PageTitle back={{ to: `/traveller/bookings/${b._id}`, label: 'Booking' }} title="Nothing to pay" body={`Booking ${b.reference} is already ${b.status.replace('_', ' ')}.`} />
        <Button to={`/traveller/bookings/${b._id}`}>View booking</Button>
      </>
    )
  }

  return (
    <>
      <PageTitle back={{ to: `/traveller/bookings/${b._id}`, label: 'Booking' }} title="Demo payment" body={`Booking ${b.reference} · ${b.packageInfo?.title}`} />
      <CheckoutSteps step={2} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <div className="flex gap-4 rounded-[var(--radius-control)] border-2 border-dashed border-warning-500/50 bg-warning-50 p-5">
            <FlaskConical className="size-7 shrink-0 text-warning-500" aria-hidden />
            <div>
              <p className="font-display text-lg font-bold tracking-wide text-warning-500">MOCK PAYMENT — DEMO ONLY</p>
              <p className="mt-1 text-[15px] leading-6 text-charcoal">
                Voyara is an academic project. This step simulates a payment so the booking workflow can be demonstrated. <strong>No money is taken, no card details are collected and nothing is stored with a bank.</strong>
              </p>
            </div>
          </div>
          <p className="mt-6 text-[15px] text-graphite">Choose an outcome to see how Voyara handles each case:</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => pay('success')}
              disabled={Boolean(busy)}
              className="flex flex-col items-start gap-2 rounded-[var(--radius-card)] border border-ivory-300 bg-white p-5 text-left transition-colors hover:border-teal-500 disabled:opacity-60"
            >
              <CheckCircle2 className="size-6 text-teal-500" aria-hidden />
              <span className="font-display font-semibold">{busy === 'success' ? 'Processing demo payment…' : 'Simulate successful payment'}</span>
              <span className="text-sm text-graphite">Seats are held and the partner receives your request.</span>
            </button>
            <button
              onClick={() => pay('failure')}
              disabled={Boolean(busy)}
              className="flex flex-col items-start gap-2 rounded-[var(--radius-card)] border border-ivory-300 bg-white p-5 text-left transition-colors hover:border-danger-500 disabled:opacity-60"
            >
              <XCircle className="size-6 text-danger-500" aria-hidden />
              <span className="font-display font-semibold">{busy === 'failure' ? 'Processing demo payment…' : 'Simulate failed payment'}</span>
              <span className="text-sm text-graphite">Nothing changes; you can try again.</span>
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-5 flex gap-2 rounded-lg bg-danger-50 p-4 text-sm text-danger-500">
              <AlertTriangle className="size-4 shrink-0" aria-hidden /> {error}
            </p>
          )}
        </Panel>
        <aside aria-label="Amount due">
          <Panel title="Amount due (demo)">
            <dl className="space-y-2 text-[15px]">
              <div className="flex justify-between">
                <dt className="text-graphite">Departure</dt>
                <dd>{formatDate(b.departureDate)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-graphite">
                  {formatPrice(b.pricePerPerson)} × {b.travellersCount}
                </dt>
                <dd>{formatPrice(b.totalAmount)}</dd>
              </div>
              <div className="flex justify-between border-t border-ivory-200 pt-3 font-display text-xl font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(b.totalAmount)}</dd>
              </div>
            </dl>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-graphite">Booking status</span>
              <StatusBadge status={b.status} />
            </div>
          </Panel>
        </aside>
      </div>
    </>
  )
}
