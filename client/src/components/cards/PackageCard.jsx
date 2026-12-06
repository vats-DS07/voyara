import { Link } from 'react-router-dom'
import { CalendarDays, Users, BadgeCheck } from 'lucide-react'
import { photo, formatPrice, formatShortDate } from '../../lib/format'
import { Rating, SaveButton } from '../ui'

/** Expects an enriched package from catalogService (destination, partner, rating). */
export default function PackageCard({ pkg, className = '' }) {
  const today = new Date().toISOString().slice(0, 10)
  const nextDeparture = pkg.departures.find((d) => d.isOpen && d.startDate > today && d.seatsLeft > 0)
  const place = pkg.destination ? (pkg.destination.name === pkg.destination.country ? pkg.destination.name : `${pkg.destination.name}, ${pkg.destination.country}`) : ''

  return (
    <article className={`group relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-ivory-200 bg-white transition-shadow duration-300 hover:shadow-lift ${className}`}>
      <div className="relative block aspect-[3/2] overflow-hidden bg-ivory-100">
        <img
          src={photo(pkg.images[0], 800)}
          alt=""
          loading="lazy"
          className="img-cover transition-transform duration-[1200ms] ease-[var(--ease-out-soft)] group-hover:scale-[1.04]"
        />
        <span className="absolute bottom-3 left-3 rounded-full bg-navy-900/80 px-3 py-1 text-xs font-medium text-ivory-50 backdrop-blur-sm">
          {pkg.durationDays} days · {pkg.durationDays - 1} nights
        </span>
      </div>
      <SaveButton type="package" id={pkg._id} label={pkg.title} className="absolute top-3 right-3 z-10" />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="truncate text-graphite">{place}</span>
          <Rating value={pkg.rating} count={pkg.reviewCount} />
        </div>
        <h3 className="mt-2 text-xl leading-tight font-semibold">
          <Link to={`/packages/${pkg.slug}`} className="after:absolute after:inset-0 focus:outline-none">
            {pkg.title}
          </Link>
        </h3>
        <p className="mt-1 flex items-center gap-1 text-sm text-mist">
          by {pkg.partner?.name}
          {pkg.partner?.verified && <BadgeCheck className="size-3.5 text-teal-500" aria-label="Verified partner" />}
        </p>
        <p className="mt-3 mb-5 line-clamp-2 text-[15px] leading-6 text-graphite">{pkg.summary}</p>

        <div className="mt-auto flex items-end justify-between gap-4 border-t border-ivory-200 pt-4">
          <div>
            <p className="text-xs text-mist">From, per person</p>
            <p className="font-display text-xl font-bold text-navy-900">{formatPrice(pkg.pricePerPerson)}</p>
          </div>
          <div className="text-right text-xs leading-5 text-graphite">
            {nextDeparture ? (
              <p className="flex items-center justify-end gap-1">
                <CalendarDays className="size-3.5 text-teal-500" aria-hidden /> Next: {formatShortDate(nextDeparture.startDate)}
              </p>
            ) : (
              <p className="text-danger-500">No open departures</p>
            )}
            <p className="flex items-center justify-end gap-1">
              <Users className="size-3.5 text-teal-500" aria-hidden /> Up to {pkg.maxGroupSize}
            </p>
          </div>
        </div>
      </div>
    </article>
  )
}
