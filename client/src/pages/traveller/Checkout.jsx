import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Minus, Plus, ShieldCheck, Users, Lock } from 'lucide-react'
import { PageTitle, Panel, LoadingState, ErrorState } from '../../components/dashboard/kit'
import { FieldShell, FormError } from '../../components/ui/form'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { getPackage } from '../../services/catalogService'
import { createBooking, validateBookingInput } from '../../services/bookingService'
import { getMe } from '../../services/accountService'
import { photo, formatDate, formatPrice, addDays } from '../../lib/format'

export function CheckoutSteps({ step }) {
  const steps = ['Traveller details', 'Demo payment', 'Confirmation']
  return (
    <ol className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" aria-label="Booking steps">
      {steps.map((s, i) => {
        const n = i + 1
        const state = n < step ? 'done' : n === step ? 'current' : 'todo'
        return (
          <li key={s} className="flex items-center gap-2" aria-current={state === 'current' ? 'step' : undefined}>
            <span className={`grid size-7 place-items-center rounded-full font-display text-xs font-bold ${state === 'todo' ? 'bg-ivory-200 text-graphite' : state === 'current' ? 'bg-navy-900 text-ivory-50' : 'bg-teal-500 text-white'}`}>{n}</span>
            <span className={state === 'current' ? 'font-semibold text-navy-900' : 'text-graphite'}>{s}</span>
            {n < steps.length && <span className="h-px w-6 bg-ivory-300" aria-hidden />}
          </li>
        )
      })}
    </ol>
  )
}

export default function Checkout() {
  const { slug } = useParams()
  const res = useResource(() => getPackage(slug), [slug])
  const me = useResource(() => getMe(), [])
  if (res.loading || me.loading) return <LoadingState />
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />
  return <CheckoutForm pkg={res.data} me={me.data} />
}

function CheckoutForm({ pkg, me }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const { notify } = useToast()
  const today = new Date().toISOString().slice(0, 10)
  const open = pkg.departures.filter((d) => d.isOpen && d.startDate > today && d.seatsLeft > 0)
  const initialDep = open.find((d) => d.id === params.get('departure')) || open[0]
  const [departureId, setDepartureId] = useState(initialDep?.id || '')
  const departure = pkg.departures.find((d) => d.id === departureId)
  const max = departure ? Math.min(departure.seatsLeft, pkg.maxGroupSize) : pkg.maxGroupSize
  const saved = me?.savedTravellers || []
  const [count, setCount] = useState(Math.max(1, Math.min(Number(params.get('travellers')) || 2, max || 1)))
  const [travellers, setTravellers] = useState(() =>
    Array.from({ length: 12 }, (_, i) => (saved[i] ? { fullName: saved[i].fullName, age: String(saved[i].age) } : { fullName: i === 0 ? user.name : '', age: '' })),
  )
  const [contact, setContact] = useState({ email: user.email, phone: me?.phone || '' })
  const [acceptPolicy, setAcceptPolicy] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  // One key per visit to this page: a double-click cannot create two bookings.
  const [idempotencyKey] = useState(() => `${pkg._id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)

  const values = { packageId: pkg._id, departureId, travellersCount: count, travellerDetails: travellers.slice(0, count), contact, acceptPolicy, idempotencyKey }
  const clear = (key) => setErrors((e) => ({ ...e, [key]: undefined }))
  const setTraveller = (i, patch) => {
    setTravellers((list) => list.map((t, x) => (x === i ? { ...t, ...patch } : t)))
    clear(`traveller_${i}_name`)
    clear(`traveller_${i}_age`)
  }

  if (!open.length) {
    return (
      <>
        <PageTitle back={{ to: `/packages/${pkg.slug}`, label: pkg.title }} title="No open departures" body="Every departure for this package is full, closed or in the past." />
        <Button to="/packages">Browse other packages</Button>
      </>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = validateBookingInput({ ...pkg, departures: pkg.departures.map((d) => ({ ...d, seatsBooked: d.seatsTotal - d.seatsLeft })) }, values)
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) {
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus())
      return
    }
    setSubmitting(true)
    try {
      const booking = await createBooking(values)
      notify(`Booking ${booking.reference} created. Complete the demo payment to send it to the partner.`, 'success')
      navigate(`/traveller/bookings/${booking._id}/pay`, { replace: true })
    } catch (err) {
      setErrors(err.errors || {})
      setFormError(err)
      setSubmitting(false)
    }
  }

  const field = (key) => ({ 'aria-invalid': errors[key] ? true : undefined, 'aria-describedby': errors[key] ? `${key}-error` : undefined })

  return (
    <>
      <PageTitle back={{ to: `/packages/${pkg.slug}`, label: pkg.title }} title="Request a booking" body="Check the departure, add each traveller and accept the cancellation policy." />
      <CheckoutSteps step={1} />
      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {formError && (
            <div>
              <FormError message={formError.message} />
              {formError.errors?.existingId && (
                <Link to={`/traveller/bookings/${formError.errors.existingId}`} className="mt-2 inline-block text-sm font-semibold text-navy-900 underline">
                  Open the existing booking
                </Link>
              )}
            </div>
          )}

          <Panel title="Departure and group">
            <fieldset>
              <legend className="field-label">Departure date</legend>
              <div className="grid gap-2 sm:grid-cols-2" {...field('departureId')} id="departureId">
                {open.map((d) => (
                  <label key={d.id} className={`flex cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-control)] border px-3.5 py-3 text-sm ${d.id === departureId ? 'border-navy-900 ring-1 ring-navy-900' : 'border-ivory-300 hover:border-navy-600'}`}>
                    <span className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="departure"
                        className="size-4 accent-navy-900"
                        checked={d.id === departureId}
                        onChange={() => {
                          setDepartureId(d.id)
                          setCount((c) => Math.min(c, Math.min(d.seatsLeft, pkg.maxGroupSize)))
                          clear('departureId')
                          clear('travellersCount')
                        }}
                      />
                      <span>
                        <span className="block font-medium">{formatDate(d.startDate)}</span>
                        <span className="block text-xs text-mist">to {formatDate(addDays(d.startDate, pkg.durationDays - 1))}</span>
                      </span>
                    </span>
                    <span className={`text-xs font-medium ${d.seatsLeft <= 3 ? 'text-warning-500' : 'text-teal-600'}`}>{d.seatsLeft} left</span>
                  </label>
                ))}
              </div>
              {errors.departureId && (
                <p id="departureId-error" className="mt-1.5 text-sm text-danger-500">
                  {errors.departureId}
                </p>
              )}
            </fieldset>
            <div className="mt-5 max-w-xs">
              <span id="count-label" className="field-label flex items-center gap-1.5">
                <Users className="size-4 text-gold-600" aria-hidden /> Travellers
              </span>
              <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-ivory-300 px-2 py-1.5" role="group" aria-labelledby="count-label">
                <button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-ivory-100 disabled:opacity-40" disabled={count <= 1} onClick={() => setCount((c) => c - 1)} aria-label="Fewer travellers">
                  <Minus className="size-4" />
                </button>
                <span className="font-display text-lg font-semibold tabular-nums" aria-live="polite">
                  {count}
                </span>
                <button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-ivory-100 disabled:opacity-40" disabled={count >= max} onClick={() => setCount((c) => c + 1)} aria-label="More travellers">
                  <Plus className="size-4" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-mist">Up to {max} on this departure.</p>
              {errors.travellersCount && <p className="mt-1.5 text-sm text-danger-500">{errors.travellersCount}</p>}
            </div>
          </Panel>

          <Panel title="Traveller details">
            {saved.length > 0 && <p className="mb-4 text-sm text-graphite">Filled from your saved travellers. Change any name or pick another saved traveller.</p>}
            <div className="space-y-4">
              {Array.from({ length: count }, (_, i) => (
                <fieldset key={i} className="rounded-[var(--radius-control)] border border-ivory-200 p-4">
                  <legend className="px-1 text-sm font-semibold">Traveller {i + 1}</legend>
                  {saved.length > 0 && (
                    <div className="mb-3">
                      <label htmlFor={`pick-${i}`} className="sr-only">
                        Fill traveller {i + 1} from saved travellers
                      </label>
                      <select
                        id={`pick-${i}`}
                        className="field-input py-2 text-sm"
                        value=""
                        onChange={(e) => {
                          const t = saved.find((s) => s._id === e.target.value)
                          if (t) setTraveller(i, { fullName: t.fullName, age: String(t.age) })
                        }}
                      >
                        <option value="">Fill from saved travellers…</option>
                        {saved.map((s) => (
                          <option key={s._id} value={s._id}>
                            {s.fullName} ({s.age})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
                    <FieldShell id={`traveller_${i}_name`} label="Full name (as on ID)" error={errors[`traveller_${i}_name`]}>
                      <input id={`traveller_${i}_name`} className="field-input" value={travellers[i].fullName} onChange={(e) => setTraveller(i, { fullName: e.target.value })} autoComplete={i === 0 ? 'name' : 'off'} {...field(`traveller_${i}_name`)} />
                    </FieldShell>
                    <FieldShell id={`traveller_${i}_age`} label="Age" error={errors[`traveller_${i}_age`]}>
                      <input id={`traveller_${i}_age`} className="field-input" type="number" min="0" max="120" inputMode="numeric" value={travellers[i].age} onChange={(e) => setTraveller(i, { age: e.target.value })} {...field(`traveller_${i}_age`)} />
                    </FieldShell>
                  </div>
                </fieldset>
              ))}
            </div>
          </Panel>

          <Panel title="Contact">
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldShell id="email" label="Email" error={errors.email}>
                <input id="email" type="email" className="field-input" autoComplete="email" value={contact.email} onChange={(e) => (setContact((c) => ({ ...c, email: e.target.value })), clear('email'))} {...field('email')} />
              </FieldShell>
              <FieldShell id="phone" label="Phone" error={errors.phone}>
                <input id="phone" type="tel" className="field-input" autoComplete="tel" placeholder="+91 98765 43210" value={contact.phone} onChange={(e) => (setContact((c) => ({ ...c, phone: e.target.value })), clear('phone'))} {...field('phone')} />
              </FieldShell>
            </div>
          </Panel>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Booking summary">
          <div className="overflow-hidden rounded-[var(--radius-card)] border border-ivory-200 bg-white shadow-soft">
            <img src={photo(pkg.images[0], 700)} alt="" className="aspect-[16/9] img-cover" />
            <div className="p-5">
              <p className="text-sm text-mist">
                {pkg.destination?.name} · {pkg.durationDays} days · {pkg.partner.name}
              </p>
              <p className="font-display text-xl font-semibold">{pkg.title}</p>
              <dl className="mt-4 space-y-2 border-t border-ivory-200 pt-4 text-[15px]">
                <div className="flex justify-between">
                  <dt className="text-graphite">Departure</dt>
                  <dd>{departure ? formatDate(departure.startDate) : '—'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-graphite">
                    {formatPrice(pkg.pricePerPerson)} × {count}
                  </dt>
                  <dd>{formatPrice(pkg.pricePerPerson * count)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-graphite">Taxes and fees</dt>
                  <dd>Included</dd>
                </div>
                <div className="flex justify-between border-t border-ivory-200 pt-3 font-display text-lg font-bold">
                  <dt>Total</dt>
                  <dd>{formatPrice(pkg.pricePerPerson * count)}</dd>
                </div>
              </dl>
              <div className="mt-4 rounded-lg bg-teal-50 p-3 text-sm text-teal-700">
                <p className="flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="size-4" aria-hidden /> Cancellation policy
                </p>
                <p className="mt-1">{pkg.cancellationPolicy}</p>
              </div>
              <label className="mt-4 flex items-start gap-2.5 text-sm">
                <input id="acceptPolicy" type="checkbox" className="mt-0.5 size-4 accent-navy-900" checked={acceptPolicy} onChange={(e) => (setAcceptPolicy(e.target.checked), clear('acceptPolicy'))} {...field('acceptPolicy')} />
                <span>I have read and accept the cancellation policy.</span>
              </label>
              {errors.acceptPolicy && (
                <p id="acceptPolicy-error" className="mt-1.5 text-sm text-danger-500">
                  {errors.acceptPolicy}
                </p>
              )}
              <Button type="submit" size="lg" className="mt-5 w-full" loading={submitting}>
                <Lock className="size-4" /> Continue to demo payment
              </Button>
              <p className="mt-3 text-center text-xs leading-5 text-mist">The next step is a clearly labelled demo payment. No card details are asked for and no money is taken.</p>
            </div>
          </div>
        </aside>
      </form>
    </>
  )
}
