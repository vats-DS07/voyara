import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Sun, Clock, Languages, Banknote, MapPin, Check, ChevronLeft } from 'lucide-react'
import NotFound from './NotFound'
import PackageCard from '../../components/cards/PackageCard'
import DestinationCard from '../../components/cards/DestinationCard'
import Button from '../../components/ui/Button'
import { Rating, SaveButton, EmptyState, Badge } from '../../components/ui'
import { getCategory, MONTHS } from '../../data/destinations'
import useResource from '../../hooks/useResource'
import { getDestination, listPackages, listDestinations } from '../../services/catalogService'
import { LoadingState, ErrorState } from '../../components/dashboard/kit'
import { photo, formatPrice } from '../../lib/format'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'

export default function DestinationDetail() {
  const { slug } = useParams()
  const res = useResource(() => getDestination(slug), [slug])
  if (res.loading) return <div className="pt-[72px]"><LoadingState /></div>
  if (res.error?.status === 404) return <NotFound />
  if (res.error) return <div className="container-page pt-28 pb-16"><ErrorState error={res.error} onRetry={res.reload} /></div>
  return <DestinationView d={res.data} />
}

function DestinationView({ d }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const { notify } = useToast()
  const pkgs = useResource(() => listPackages({ destination: d.slug, limit: 12 }), [d.slug])
  const sim = useResource(() => listDestinations({ category: d.categories[0], limit: 4 }), [d.slug])
  const related = pkgs.data?.items || []
  const similar = (sim.data?.items || []).filter((x) => x._id !== d._id).slice(0, 3)
  const [hero, ...gallery] = d.images

  const planTrip = () => {
    const target = `/traveller/trips/new?destination=${d.slug}${params.get('travellers') ? `&travellers=${params.get('travellers')}` : ''}`
    if (!user) {
      notify('Sign in as a traveller to plan a trip here.', 'info')
      navigate(`/login?redirect=${encodeURIComponent(target)}`)
      return
    }
    if (user.role !== 'traveller') {
      notify('Trip planning is for traveller accounts.', 'info')
      return
    }
    navigate(target)
  }

  return (
    <article>
      {/* Hero */}
      <header className="relative isolate h-[min(78svh,720px)] min-h-[520px] overflow-hidden bg-navy-950">
        <img src={photo(hero, 2000)} alt={`${d.name}, ${d.country}`} className="animate-settle img-cover" fetchPriority="high" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/25 to-navy-950/50" />
        <div className="container-page absolute inset-x-0 top-[96px]">
          <Link to="/destinations" className="inline-flex items-center gap-1 text-sm text-ivory-200 hover:text-white">
            <ChevronLeft className="size-4" /> All destinations
          </Link>
        </div>
        <div className="container-page absolute inset-x-0 bottom-0 flex flex-col gap-6 pb-12 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="flex items-center gap-1.5 text-ivory-200">
              <MapPin className="size-4 text-gold-300" aria-hidden /> {d.country} · {d.continent}
            </p>
            <h1 className="mt-2 text-[clamp(3rem,8vw,6rem)] leading-[0.95] font-semibold tracking-[-0.04em] text-white">{d.name}</h1>
            <p className="mt-4 text-lg text-ivory-100">{d.tagline}</p>
          </div>
          <div className="flex items-center gap-3">
            <SaveButton type="destination" id={d._id} label={d.name} className="size-12" />
            <Button variant="gold" size="lg" onClick={planTrip}>
              Plan a trip here
            </Button>
          </div>
        </div>
      </header>

      <div className="container-page grid gap-14 py-14 md:py-20 lg:grid-cols-[1fr_340px] lg:gap-20">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {d.categories.map((c) => (
              <Badge key={c} tone="gold">
                {getCategory(c)?.label}
              </Badge>
            ))}
            {d.rating != null && <Rating value={d.rating} className="ml-1" />}
          </div>
          <p className="mt-6 max-w-[62ch] font-display text-xl leading-9 text-navy-800 md:text-[22px]">{d.description}</p>

          <h2 className="mt-14 text-2xl font-semibold">Highlights</h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {d.highlights.map((h) => (
              <li key={h} className="flex items-start gap-3 rounded-[var(--radius-control)] border border-ivory-200 bg-white px-4 py-3.5">
                <Check className="mt-0.5 size-4 shrink-0 text-teal-500" aria-hidden />
                <span className="text-[15px] text-navy-900">{h}</span>
              </li>
            ))}
          </ul>

          {gallery.length > 0 && (
            <>
              <h2 className="mt-14 text-2xl font-semibold">Gallery</h2>
              <div className={`mt-5 grid gap-4 ${gallery.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                {gallery.map((img) => (
                  <div key={img} className={`overflow-hidden rounded-[var(--radius-card)] bg-ivory-100 ${gallery.length > 1 ? 'aspect-[4/3]' : 'aspect-[16/9]'}`}>
                    <img src={photo(img, 900)} alt={`${d.name} scene`} loading="lazy" className="img-cover" />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Facts */}
        <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Destination facts">
          <div className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-6 shadow-soft">
            {d.startingPrice ? (
              <>
                <p className="text-sm text-mist">Packages from</p>
                <p className="font-display text-3xl font-bold">{formatPrice(d.startingPrice)}</p>
                <p className="text-sm text-mist">per person</p>
              </>
            ) : (
              <p className="font-display text-xl font-semibold">Plan your own trip</p>
            )}

            <dl className="mt-6 space-y-4 border-t border-ivory-200 pt-6 text-[15px]">
              <Fact icon={Sun} label="Best season" value={d.bestSeason} />
              <Fact icon={Clock} label="Ideal length" value={d.idealDuration} />
              <Fact icon={Languages} label="Language" value={d.language} />
              <Fact icon={Banknote} label="Currency" value={d.currency} />
            </dl>

            <div className="mt-6 border-t border-ivory-200 pt-6">
              <p className="mb-3 text-sm font-medium text-navy-900">Good months to go</p>
              <ol className="grid grid-cols-12 gap-1" aria-label="Months of the year, good months highlighted">
                {MONTHS.map((m, i) => {
                  const good = d.bestMonths.includes(i + 1)
                  return (
                    <li key={m} className="text-center">
                      <span
                        className={`block h-7 rounded-[4px] ${good ? 'bg-teal-500' : 'bg-ivory-100'}`}
                        title={`${m}${good ? ' — good time to visit' : ''}`}
                      />
                      <span className={`mt-1 block text-[10px] ${good ? 'font-semibold text-teal-700' : 'text-mist'}`}>
                        {m.charAt(0)}
                        <span className="sr-only">
                          {m.slice(1)}
                          {good ? ', good' : ''}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ol>
            </div>

            <Button className="mt-6 w-full" onClick={planTrip}>
              Plan a trip here
            </Button>
            <Button
              variant="outline"
              className="mt-3 w-full"
              href={`https://www.openstreetmap.org/?mlat=${d.coordinates.lat}&mlon=${d.coordinates.lng}#map=9/${d.coordinates.lat}/${d.coordinates.lng}`}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin className="size-4" /> View on map
            </Button>
          </div>
        </aside>
      </div>

      {/* Packages */}
      <section className="border-t border-ivory-200 bg-ivory-100 py-16 md:py-20" aria-labelledby="dest-packages">
        <div className="container-page">
          <h2 id="dest-packages" className="text-[clamp(1.75rem,3vw,2.4rem)] font-semibold">
            Packages in {d.name}
          </h2>
          <div className="mt-8">
            {related.length > 0 ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {related.map((p) => (
                  <PackageCard key={p._id} pkg={p} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={MapPin}
                title={`No packages for ${d.name} yet`}
                body="You can still build your own trip and itinerary here. Partners add new packages regularly."
                action={
                  <Button variant="outline" to="/packages">
                    Browse all packages
                  </Button>
                }
              />
            )}
          </div>
        </div>
      </section>

      {similar.length > 0 && (
        <section className="container-page py-16 md:py-20" aria-labelledby="similar">
          <h2 id="similar" className="text-[clamp(1.75rem,3vw,2.4rem)] font-semibold">
            You might also like
          </h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((x) => (
              <DestinationCard key={x._id} destination={x} />
            ))}
          </div>
        </section>
      )}
    </article>
  )
}

function Fact({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-[18px] shrink-0 text-gold-600" aria-hidden />
      <div>
        <dt className="text-sm text-mist">{label}</dt>
        <dd className="text-navy-900">{value}</dd>
      </div>
    </div>
  )
}
