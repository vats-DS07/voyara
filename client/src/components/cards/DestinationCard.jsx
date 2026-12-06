import { Link } from 'react-router-dom'
import { photo, formatPrice } from '../../lib/format'
import { SaveButton } from '../ui'

/**
 * Photo-led destination card.
 * `size="feature"` is the tall editorial card used once per grid.
 */
export default function DestinationCard({ destination: d, size = 'regular', className = '' }) {
  const feature = size === 'feature'
  return (
    <div
      className={`group relative overflow-hidden rounded-[var(--radius-media)] bg-navy-800 ${
        feature ? 'aspect-[4/5] lg:aspect-auto lg:h-full' : 'aspect-[4/3]'
      } ${className}`}
    >
      <img
        src={photo(d.images[0], feature ? 1400 : 900)}
        alt=""
        loading="lazy"
        className="img-cover transition-transform duration-[1200ms] ease-[var(--ease-out-soft)] group-hover:scale-[1.04]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/15 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
        <p className="text-sm text-ivory-200">{d.country}</p>
        <h3 className={`mt-0.5 font-semibold text-white ${feature ? 'text-3xl sm:text-4xl' : 'text-2xl'}`}>
          <Link to={`/destinations/${d.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {d.name}
          </Link>
        </h3>
        {feature && <p className="mt-2 max-w-sm text-[15px] leading-6 text-ivory-200">{d.tagline}</p>}
        <p className="mt-3 text-sm text-ivory-200">
          {d.startingPrice ? (
            <>
              Packages from <span className="font-semibold text-gold-300">{formatPrice(d.startingPrice)}</span>
            </>
          ) : (
            'Plan your own trip here'
          )}
        </p>
      </div>
      <SaveButton type="destination" id={d._id} label={d.name} className="absolute top-4 right-4 z-10" />
      {/* Focus ring for the stretched link */}
      <span className="pointer-events-none absolute inset-0 rounded-[var(--radius-media)] ring-gold-500 ring-offset-2 group-has-[a:focus-visible]:ring-2" />
    </div>
  )
}
