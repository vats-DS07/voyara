import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarRange, BadgeCheck, Receipt, Wallet, ArrowUpRight, Quote, Clock } from 'lucide-react'
import SearchTicket from '../../components/home/SearchTicket'
import DestinationCard from '../../components/cards/DestinationCard'
import PackageCard from '../../components/cards/PackageCard'
import Button from '../../components/ui/Button'
import { SectionHeader, DemoNote, Skeleton } from '../../components/ui'
import { CATEGORIES } from '../../data/destinations'
import useResource from '../../hooks/useResource'
import { listDestinations, listPackages, subscribeNewsletter } from '../../services/catalogService'
import { USE_MOCK } from '../../services/api'
import { testimonials, articles, reasons, steps } from '../../data/content'
import { photo } from '../../lib/format'
import { useToast } from '../../context/ToastContext'

const ICONS = { CalendarRange, BadgeCheck, Receipt, Wallet }
const HERO_IMAGE = '1506905925346-21bda4d32df4'

export default function Home() {
  const all = useResource(() => listDestinations({ limit: 100 }), [])
  const pkgs = useResource(() => listPackages({ featured: true, limit: 3 }), [])
  const destinations = all.data?.items || []
  const featuredDestinations = destinations.filter((d) => d.featured).slice(0, 5)
  const featuredPackages = pkgs.data?.items || []

  return (
    <>
      <Hero />

      {/* Popular destinations */}
      <section className="container-page pt-20 pb-24 md:pt-24 md:pb-28" aria-labelledby="popular-heading">
        <SectionHeader
          eyebrow="Popular destinations"
          title={<span id="popular-heading">Where travellers are heading this season</span>}
          action={
            <Button to="/destinations" variant="outline">
              {destinations.length ? `All ${destinations.length} destinations` : 'All destinations'}
            </Button>
          }
        />
        <div className="mt-12 grid gap-4 sm:gap-5 lg:grid-cols-[1.15fr_1fr_1fr] lg:grid-rows-2">
          {all.loading ? (
            <>
              <Skeleton className="aspect-[4/5] lg:row-span-2 lg:aspect-auto" />
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="aspect-[4/3]" />
              ))}
            </>
          ) : (
            featuredDestinations.map((d, i) => <DestinationCard key={d._id} destination={d} size={i === 0 ? 'feature' : 'regular'} className={i === 0 ? 'lg:row-span-2' : ''} />)
          )}
        </div>
      </section>

      {/* Categories */}
      <section className="border-y border-ivory-200 bg-white py-20" aria-labelledby="mood-heading">
        <div className="container-page">
          <SectionHeader
            eyebrow="Travel categories"
            title={<span id="mood-heading">Start with the kind of trip you want</span>}
          />
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CATEGORIES.map((c) => {
              const count = destinations.filter((d) => d.categories.includes(c.id)).length
              return (
                <li key={c.id}>
                  <Link
                    to={`/destinations?category=${c.id}`}
                    className="group block overflow-hidden rounded-[var(--radius-card)] border border-ivory-200 bg-ivory-50 transition-colors hover:border-ivory-300"
                  >
                    <div className="aspect-[5/4] overflow-hidden">
                      <img
                        src={photo(c.image, 500)}
                        alt=""
                        loading="lazy"
                        className="img-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                    <div className="px-4 py-3.5">
                      <p className="font-display text-[15px] font-semibold">{c.label}</p>
                      <p className="mt-0.5 text-sm text-mist">{count} destinations</p>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      {/* Featured packages */}
      <section className="container-page py-24 md:py-28" aria-labelledby="packages-heading">
        <SectionHeader
          eyebrow="Featured packages"
          title={<span id="packages-heading">Ready-made trips from vetted partners</span>}
          body="Every package lists its partner, departures and full cancellation terms before you request a booking."
          action={
            <Button to="/packages" variant="outline">
              Browse packages
            </Button>
          }
        />
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {pkgs.loading
            ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-[430px]" />)
            : featuredPackages.map((p) => <PackageCard key={p._id} pkg={p} />)}
        </div>
        <DemoNote className="mt-6">Partners, prices and departures shown are demo data for this academic project.</DemoNote>
      </section>

      {/* Why Voyara */}
      <section className="bg-ivory-100 py-24 md:py-28" aria-labelledby="why-heading">
        <div className="container-page grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div className="relative">
            <div className="aspect-[4/5] overflow-hidden rounded-[var(--radius-media)]">
              <img src={photo('1527631746610-bca00a040d60', 1000)} alt="A traveller walking down a narrow old-town lane" loading="lazy" className="img-cover" />
            </div>
            <div className="absolute -right-4 bottom-8 hidden w-56 overflow-hidden rounded-[var(--radius-card)] border-4 border-ivory-100 shadow-lift sm:block lg:-right-10">
              <img src={photo('1488646953014-85cb44e25828', 500)} alt="A map, notebook and camera laid out for trip planning" loading="lazy" className="aspect-square img-cover" />
            </div>
          </div>
          <div>
            <SectionHeader
              eyebrow="Why Voyara"
              title={<span id="why-heading">Everything between the idea and the departure gate</span>}
            />
            <dl className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2">
              {reasons.map((r) => {
                const Icon = ICONS[r.icon]
                return (
                  <div key={r.title}>
                    <dt>
                      <span className="mb-4 grid size-11 place-items-center rounded-full bg-navy-900 text-gold-300">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="font-display text-lg font-semibold">{r.title}</span>
                    </dt>
                    <dd className="text-body mt-2">{r.body}</dd>
                  </div>
                )
              })}
            </dl>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-navy-900 py-24 text-ivory-50 md:py-28" aria-labelledby="how-heading">
        <div className="container-page">
          <SectionHeader
            tone="light"
            eyebrow="How it works"
            title={<span id="how-heading">From first idea to boarding pass in four steps</span>}
          />
          <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {steps.map((s, i) => (
              <li key={s.title} className="relative border-t border-white/15 pt-6">
                <span className="absolute -top-px left-0 h-px w-12 bg-gold-500" aria-hidden />
                <span className="font-display text-5xl font-light text-gold-300 tabular-nums">{i + 1}</span>
                <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-7 text-ivory-300">{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-14 flex flex-wrap gap-3">
            <Button to="/register" variant="gold" size="lg">
              Create a free account
            </Button>
            <Button to="/packages" variant="outline-light" size="lg">
              See packages first
            </Button>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="container-page py-24 md:py-28" aria-labelledby="stories-heading">
        <SectionHeader eyebrow="Traveller stories" title={<span id="stories-heading">What planning with Voyara feels like</span>} />
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {testimonials.map((t, i) => (
            <figure
              key={t.id}
              className={`flex flex-col rounded-[var(--radius-card)] p-7 ${
                i === 0 ? 'bg-navy-900 text-ivory-50' : 'border border-ivory-200 bg-white'
              }`}
            >
              <Quote className={`size-7 ${i === 0 ? 'text-gold-300' : 'text-gold-500'}`} aria-hidden />
              <blockquote className={`mt-5 flex-1 font-display text-lg leading-8 font-medium ${i === 0 ? '' : 'text-navy-900'}`}>
                {t.quote}
              </blockquote>
              <figcaption className={`mt-6 text-sm ${i === 0 ? 'text-ivory-300' : 'text-mist'}`}>
                <span className={`font-semibold ${i === 0 ? 'text-ivory-50' : 'text-navy-900'}`}>{t.name}</span> on {t.trip}
              </figcaption>
            </figure>
          ))}
        </div>
        <DemoNote className="mt-6">These are illustrative sample stories written for this demo. Verified reviews from completed bookings will appear on each package.</DemoNote>
      </section>

      {/* Travel inspiration */}
      <section className="border-t border-ivory-200 bg-white py-24 md:py-28" aria-labelledby="inspiration-heading">
        <div className="container-page">
          <SectionHeader eyebrow="Travel inspiration" title={<span id="inspiration-heading">Notes for the next trip</span>} />
          <div className="mt-12 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <ArticleCard article={articles[0]} destinations={destinations} large />
            <div className="grid content-start gap-10">
              {articles.slice(1).map((a) => (
                <ArticleCard key={a.id} article={a} destinations={destinations} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <Newsletter />
    </>
  )
}

function Hero() {
  return (
    <section className="relative isolate" aria-labelledby="hero-heading">
      <div className="relative h-[min(100svh,880px)] min-h-[620px] overflow-hidden bg-navy-950">
        <img
          src={photo(HERO_IMAGE, 2200)}
          alt="Mountain peaks rising above a sea of clouds at dusk"
          fetchPriority="high"
          className="animate-settle img-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/30 to-navy-950/45" />
        <div className="container-page absolute inset-x-0 bottom-0 pb-[260px] md:pb-28">
          <p className="animate-rise max-w-md text-[15px] text-ivory-200" style={{ animationDelay: '120ms' }}>
            Destinations, partner packages and day-wise itineraries in one place.
          </p>
          <h1
            id="hero-heading"
            className="animate-rise mt-4 text-[clamp(3.1rem,9vw,7.4rem)] leading-[0.92] font-semibold tracking-[-0.045em] text-ivory-50"
            style={{ animationDelay: '220ms' }}
          >
            Plan beautifully.
            <br />
            Travel freely.
          </h1>
        </div>
      </div>
      <div className="container-page relative z-20 -mt-[230px] md:-mt-[46px]">
        <div className="animate-rise" style={{ animationDelay: '420ms' }}>
          <SearchTicket />
        </div>
      </div>
    </section>
  )
}

function ArticleCard({ article: a, destinations, large }) {
  const destination = destinations.find((d) => d.slug === a.destinationSlug)
  return (
    <article className={`group relative grid gap-5 ${large ? '' : 'sm:grid-cols-[200px_1fr] sm:items-center'}`}>
      <div className={`overflow-hidden rounded-[var(--radius-card)] bg-ivory-100 ${large ? 'aspect-[16/10]' : 'aspect-[4/3]'}`}>
        <img src={photo(a.image, large ? 1200 : 500)} alt="" loading="lazy" className="img-cover transition-transform duration-700 group-hover:scale-[1.03]" />
      </div>
      <div>
        <p className="flex items-center gap-1.5 text-sm text-mist">
          <Clock className="size-3.5" aria-hidden /> {a.readTime} min read · {destination?.name}
        </p>
        <h3 className={`mt-2 leading-snug font-semibold ${large ? 'text-2xl sm:text-3xl' : 'text-lg'}`}>
          <Link to={`/destinations/${a.destinationSlug}`} className="after:absolute after:inset-0">
            {a.title}
          </Link>
        </h3>
        <p className={`text-body mt-2 ${large ? '' : 'line-clamp-2'}`}>{a.excerpt}</p>
        <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-navy-900 group-hover:text-gold-700">
          Explore {destination?.name} <ArrowUpRight className="size-4" aria-hidden />
        </p>
      </div>
    </article>
  )
}

function Newsletter() {
  const { notify } = useToast()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Enter a valid email address, like name@example.com.')
      return
    }
    try {
      await subscribeNewsletter(email.trim())
      setEmail('')
      setError('')
      notify(USE_MOCK ? 'You are on the list. In preview mode this is saved in your browser only.' : 'You are on the list.', 'success', 'Subscribed')
    } catch (err) {
      setError(err.errors?.email || err.message || 'Could not subscribe. Try again.')
    }
  }

  return (
    <section className="relative overflow-hidden bg-navy-800 text-ivory-50" aria-labelledby="newsletter-heading">
      <img src={photo('1436491865332-7a61a109cc05', 1800)} alt="" loading="lazy" className="absolute inset-0 img-cover opacity-25" />
      <div className="absolute inset-0 bg-gradient-to-r from-navy-900 via-navy-900/85 to-navy-900/40" />
      <div className="container-page relative grid gap-10 py-20 md:py-24 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 id="newsletter-heading" className="text-[clamp(1.9rem,3.4vw,2.75rem)] leading-[1.08] font-semibold">
            One letter a month, one place worth going
          </h2>
          <p className="mt-4 max-w-md text-[17px] leading-7 text-ivory-200">
            Seasonal picks, new partner packages and planning notes. Unsubscribe any time.
          </p>
        </div>
        <form onSubmit={submit} noValidate className="w-full max-w-lg lg:justify-self-end">
          <label htmlFor="newsletter-email" className="mb-2 block text-sm font-medium text-ivory-200">
            Email address
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="newsletter-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (error) setError('')
              }}
              placeholder="you@example.com"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'newsletter-error' : undefined}
              className="h-13 flex-1 rounded-[var(--radius-control)] border border-white/20 bg-white/10 px-4 text-ivory-50 placeholder:text-ivory-300 outline-none focus:border-gold-300 focus:bg-white/15"
            />
            <Button type="submit" variant="gold" size="lg">
              Subscribe
            </Button>
          </div>
          {error && (
            <p id="newsletter-error" className="mt-2 text-sm text-gold-300">
              {error}
            </p>
          )}
        </form>
      </div>
    </section>
  )
}
