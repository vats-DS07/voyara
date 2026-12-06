import { useMemo, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Check, X, ShieldCheck, Users, Minus, Plus, CalendarDays, Building2, ChevronLeft } from 'lucide-react'
import NotFound from './NotFound'
import Button from '../../components/ui/Button'
import { Rating, SaveButton, Badge, DemoNote } from '../../components/ui'
import { getCategory } from '../../data/destinations'
import useResource from '../../hooks/useResource'
import { getPackage, listPackageReviews } from '../../services/catalogService'
import { LoadingState, ErrorState, Stars } from '../../components/dashboard/kit'

const seatsLeft = (d) => d.seatsLeft ?? Math.max(0, d.seatsTotal - d.seatsBooked)
import { photo, formatPrice, formatDate, addDays } from '../../lib/format'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'

export default function PackageDetail() {
  const { slug } = useParams()
  const res = useResource(() => getPackage(slug), [slug])
  if (res.loading) return <div className="pt-[72px]"><LoadingState /></div>
  if (res.error?.status === 404) return <NotFound />
  if (res.error) return <div className="container-page pt-28 pb-16"><ErrorState error={res.error} onRetry={res.reload} /></div>
  return <PackageView key={res.data._id} pkg={res.data} />
}

function PackageView({ pkg }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { notify } = useToast()
  const destination = pkg.destination
  const partner = pkg.partner
  const today = new Date().toISOString().slice(0, 10)
  const bookable = (d) => d.isOpen && d.startDate > today && seatsLeft(d) > 0
  const visibleDepartures = pkg.departures.filter((d) => d.startDate > today)
  const firstOpen = pkg.departures.find(bookable)
  const [departureId, setDepartureId] = useState(firstOpen?.id ?? '')
  const [travellers, setTravellers] = useState(2)
  const [error, setError] = useState('')

  const departure = pkg.departures.find((d) => d.id === departureId)
  const maxTravellers = departure ? Math.min(seatsLeft(departure), pkg.maxGroupSize) : pkg.maxGroupSize
  const total = useMemo(() => pkg.pricePerPerson * travellers, [pkg.pricePerPerson, travellers])

  const chooseDeparture = (d) => {
    setDepartureId(d.id)
    setTravellers((t) => Math.min(t, Math.min(seatsLeft(d), pkg.maxGroupSize)))
    setError('')
  }

  const requestBooking = () => {
    if (!departure) return setError('Choose a departure date to continue.')
    if (travellers < 1 || travellers > maxTravellers) {
      return setError(`This departure can take up to ${maxTravellers} travellers.`)
    }
    const target = `/traveller/checkout/${pkg.slug}?departure=${departure.id}&travellers=${travellers}`
    if (!user) {
      notify('Sign in as a traveller to request this booking.', 'info')
      return navigate(`/login?redirect=${encodeURIComponent(target)}`)
    }
    if (user.role !== 'traveller') {
      return notify('Only traveller accounts can request bookings.', 'error', 'Booking not available')
    }
    navigate(target)
  }

  return (
    <article className="pt-[72px]">
      <div className="container-page pt-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-mist">
          <Link to="/packages" className="inline-flex items-center gap-1 hover:text-navy-900">
            <ChevronLeft className="size-4" /> Packages
          </Link>
          <span aria-hidden>/</span>
          <Link to={`/destinations/${destination.slug}`} className="hover:text-navy-900">
            {destination.name}
          </Link>
        </nav>

        {/* Gallery */}
        <div className="mt-6 grid gap-3 md:h-[480px] md:grid-cols-[2fr_1fr] md:grid-rows-2">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-media)] bg-ivory-100 md:row-span-2 md:aspect-auto">
            <img src={photo(pkg.images[0], 1600)} alt={`${pkg.title}, ${destination.name}`} className="img-cover" fetchPriority="high" />
            <SaveButton type="package" id={pkg._id} label={pkg.title} className="absolute top-4 right-4" />
          </div>
          {pkg.images.slice(1, 3).map((img) => (
            <div key={img} className="hidden overflow-hidden rounded-[var(--radius-media)] bg-ivory-100 md:block">
              <img src={photo(img, 800)} alt="" loading="lazy" className="img-cover" />
            </div>
          ))}
          {pkg.images.length < 3 && (
            <div className="hidden flex-col justify-end rounded-[var(--radius-media)] bg-navy-900 p-6 text-ivory-50 md:flex">
              <p className="text-sm text-ivory-300">Best season in {destination.name}</p>
              <p className="mt-1 font-display text-xl font-semibold">{destination.bestSeason}</p>
            </div>
          )}
        </div>
      </div>

      <div className="container-page grid gap-14 py-12 md:py-16 lg:grid-cols-[1fr_380px] lg:gap-16">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="gold">{getCategory(pkg.category)?.label}</Badge>
            <Badge>
              {pkg.durationDays} days · {pkg.durationDays - 1} nights
            </Badge>
            <Rating value={pkg.rating} count={pkg.reviewCount} className="ml-1" />
          </div>
          <h1 className="mt-4 text-[clamp(2.2rem,4.5vw,3.5rem)] leading-[1.02] font-semibold tracking-[-0.035em]">{pkg.title}</h1>
          <p className="mt-2 text-graphite">
            {destination.name === destination.country ? destination.name : `${destination.name}, ${destination.country}`}
          </p>
          <p className="mt-6 max-w-[62ch] font-display text-xl leading-9 text-navy-800">{pkg.summary}</p>

          <div className="mt-8 flex items-center gap-4 rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ivory-100 text-navy-900">
              <Building2 className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm text-mist">Operated by</p>
              <p className="font-display font-semibold">{partner.name}</p>
              <p className="text-sm text-graphite">
                {[partner.city, partner.since && `Voyara partner since ${partner.since}`, partner.verified && 'Verified'].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          {/* Itinerary */}
          <section className="mt-14" aria-labelledby="itinerary">
            <h2 id="itinerary" className="text-2xl font-semibold">
              Day by day
            </h2>
            <ol className="relative mt-6 border-l border-ivory-300 pl-8">
              {pkg.itinerary.map((day) => (
                <li key={day.day} className="relative pb-8 last:pb-0">
                  <span className="absolute top-0 -left-[49px] grid size-8 place-items-center rounded-full border border-ivory-300 bg-ivory-50 font-display text-sm font-bold text-navy-900">
                    {day.day}
                  </span>
                  <h3 className="text-lg leading-8 font-semibold">{day.title}</h3>
                  {departure && (
                    <p className="text-sm text-mist">{formatDate(addDays(departure.startDate, day.day - 1), { weekday: 'short' })}</p>
                  )}
                  <p className="text-body mt-1.5">{day.description}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Inclusions */}
          <section className="mt-14 grid gap-8 sm:grid-cols-2" aria-label="What is included">
            <div>
              <h2 className="text-xl font-semibold">Included</h2>
              <ul className="mt-4 space-y-3">
                {pkg.inclusions.map((i) => (
                  <li key={i} className="flex gap-3 text-[15px] text-navy-900">
                    <Check className="mt-0.5 size-4 shrink-0 text-teal-500" aria-hidden /> {i}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-xl font-semibold">Not included</h2>
              <ul className="mt-4 space-y-3">
                {pkg.exclusions.map((i) => (
                  <li key={i} className="flex gap-3 text-[15px] text-graphite">
                    <X className="mt-0.5 size-4 shrink-0 text-mist" aria-hidden /> {i}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="mt-14 rounded-[var(--radius-card)] bg-teal-50 p-6" aria-labelledby="cancel">
            <h2 id="cancel" className="flex items-center gap-2 text-lg font-semibold text-teal-700">
              <ShieldCheck className="size-5" aria-hidden /> Cancellation policy
            </h2>
            <p className="mt-2 text-[15px] leading-7 text-teal-700">{pkg.cancellationPolicy}</p>
          </section>

          <PackageReviews pkg={pkg} />
        </div>

        {/* Booking panel */}
        <aside id="booking-panel" className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start" aria-label="Request a booking">
          <div className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-6 shadow-lift">
            <p className="text-sm text-mist">Price per person</p>
            <p className="font-display text-3xl font-bold">{formatPrice(pkg.pricePerPerson)}</p>

            <fieldset className="mt-6">
              <legend className="field-label flex items-center gap-1.5">
                <CalendarDays className="size-4 text-gold-600" aria-hidden /> Departure
              </legend>
              <div className="space-y-2">
                {visibleDepartures.map((d) => {
                  const left = seatsLeft(d)
                  const soldOut = !bookable(d)
                  const selected = d.id === departureId
                  return (
                    <label
                      key={d.id}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-control)] border px-3.5 py-3 text-sm transition-colors ${
                        soldOut
                          ? 'cursor-not-allowed border-ivory-200 bg-ivory-50 text-mist'
                          : selected
                            ? 'border-navy-900 bg-ivory-50 ring-1 ring-navy-900'
                            : 'border-ivory-300 hover:border-navy-600'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="departure"
                          value={d.id}
                          checked={selected}
                          disabled={soldOut}
                          onChange={() => chooseDeparture(d)}
                          className="size-4 accent-navy-900"
                        />
                        <span>
                          <span className={`block font-medium ${soldOut ? 'line-through' : 'text-navy-900'}`}>
                            {formatDate(d.startDate)}
                          </span>
                          <span className="block text-xs text-mist">to {formatDate(addDays(d.startDate, pkg.durationDays - 1))}</span>
                        </span>
                      </span>
                      <span className={`text-xs font-medium ${soldOut ? 'text-danger-500' : left <= 3 ? 'text-warning-500' : 'text-teal-600'}`}>
                        {!d.isOpen ? 'Closed' : soldOut ? 'Full' : `${left} ${left === 1 ? 'seat' : 'seats'} left`}
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <div className="mt-6">
              <span id="pkg-travellers" className="field-label flex items-center gap-1.5">
                <Users className="size-4 text-gold-600" aria-hidden /> Travellers
              </span>
              <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-ivory-300 px-2 py-1.5" role="group" aria-labelledby="pkg-travellers">
                <button
                  type="button"
                  className="grid size-9 place-items-center rounded-lg hover:bg-ivory-100 disabled:opacity-40"
                  onClick={() => setTravellers((t) => Math.max(1, t - 1))}
                  disabled={travellers <= 1}
                  aria-label="Fewer travellers"
                >
                  <Minus className="size-4" />
                </button>
                <span className="font-display text-lg font-semibold tabular-nums" aria-live="polite">
                  {travellers}
                </span>
                <button
                  type="button"
                  className="grid size-9 place-items-center rounded-lg hover:bg-ivory-100 disabled:opacity-40"
                  onClick={() => setTravellers((t) => Math.min(maxTravellers, t + 1))}
                  disabled={travellers >= maxTravellers}
                  aria-label="More travellers"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              {departure && <p className="mt-1.5 text-xs text-mist">Up to {maxTravellers} on this departure.</p>}
            </div>

            <dl className="mt-6 space-y-2 border-t border-ivory-200 pt-5 text-[15px]">
              <div className="flex justify-between text-graphite">
                <dt>
                  {formatPrice(pkg.pricePerPerson)} × {travellers}
                </dt>
                <dd>{formatPrice(total)}</dd>
              </div>
              <div className="flex justify-between text-graphite">
                <dt>Taxes and fees</dt>
                <dd>Included</dd>
              </div>
              <div className="flex justify-between border-t border-ivory-200 pt-3 font-display text-lg font-bold text-navy-900">
                <dt>Total</dt>
                <dd>{formatPrice(total)}</dd>
              </div>
            </dl>

            {error && (
              <p role="alert" className="mt-4 rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-500">
                {error}
              </p>
            )}

            <Button className="mt-5 w-full" size="lg" onClick={requestBooking} disabled={!firstOpen}>
              {firstOpen ? 'Request booking' : 'No open departures'}
            </Button>
            <DemoNote className="mt-3 text-center">
              You won’t be charged. The partner confirms each request, and payment in Voyara is a clearly labelled demo.
            </DemoNote>
          </div>
        </aside>
      </div>

      {/* Mobile: keep the price and the way to book in reach */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ivory-200 bg-white/95 px-5 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-mist">Per person</p>
            <p className="font-display text-lg font-bold">{formatPrice(pkg.pricePerPerson)}</p>
          </div>
          <Button
            onClick={() => document.getElementById('booking-panel')?.scrollIntoView({ behavior: 'smooth' })}
            disabled={!firstOpen}
          >
            {firstOpen ? 'Choose a departure' : 'No open departures'}
          </Button>
        </div>
      </div>
      <div className="h-20 lg:hidden" aria-hidden />
    </article>
  )
}

function PackageReviews({ pkg }) {
  const [page, setPage] = useState(1)
  const res = useResource(() => listPackageReviews(pkg._id, { page, limit: 4 }), [pkg._id, page])
  return (
    <section className="mt-14" aria-labelledby="reviews">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="reviews" className="text-2xl font-semibold">
          Traveller reviews
        </h2>
        {pkg.rating != null && (
          <p className="flex items-center gap-2 text-graphite">
            <Stars value={Math.floor(pkg.rating)} /> <span className="font-semibold text-navy-900">{pkg.rating.toFixed(1)}</span> from {pkg.reviewCount} {pkg.reviewCount === 1 ? 'review' : 'reviews'}
          </p>
        )}
      </div>
      <DemoNote className="mt-1">Reviews come from completed bookings and are checked by Voyara. In preview mode they are from demo accounts.</DemoNote>
      {res.loading ? (
        <LoadingState />
      ) : res.data?.items.length ? (
        <>
          <ul className="mt-6 space-y-4">
            {res.data.items.map((r) => (
              <li key={r._id} className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Stars value={r.rating} />
                  <span className="text-sm text-mist">
                    {r.authorName} · {formatDate(r.createdAt)}
                  </span>
                </div>
                {r.title && <p className="mt-2 font-semibold">{r.title}</p>}
                <p className="text-body mt-1">{r.comment}</p>
                {r.partnerReply && (
                  <p className="mt-3 rounded-lg bg-ivory-50 p-3 text-sm text-graphite">
                    <span className="font-semibold">Reply from {pkg.partner.name}:</span> {r.partnerReply}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {res.data.totalPages > 1 && (
            <div className="mt-4 flex items-center gap-3 text-sm">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Newer
              </Button>
              <span className="text-graphite">
                Page {res.data.page} of {res.data.totalPages}
              </span>
              <Button size="sm" variant="outline" disabled={page >= res.data.totalPages} onClick={() => setPage(page + 1)}>
                Older
              </Button>
            </div>
          )}
        </>
      ) : (
        <p className="mt-6 rounded-[var(--radius-card)] border border-dashed border-ivory-300 p-6 text-center text-sm text-mist">No reviews yet. Travellers can review this package after their trip.</p>
      )}
    </section>
  )
}
