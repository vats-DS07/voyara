import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import { photo } from '../../lib/format'
import useResource from '../../hooks/useResource'
import { listDestinations, listPackages } from '../../services/catalogService'

const PRINCIPLES = [
  {
    title: 'Honest by default',
    body: 'Prices show the full total for your group. Cancellation terms sit next to the booking button, not in the footer.',
  },
  {
    title: 'Planning is the product',
    body: 'A day-wise itinerary, a budget and an expense log belong in the same place as the booking.',
  },
  {
    title: 'Partners stay accountable',
    body: 'Partners manage only their own packages and bookings, and every listing is reviewed before it goes live.',
  },
]

const ROLES = [
  { title: 'Travellers', body: 'Discover destinations, plan trips day by day, request bookings and review completed trips.' },
  { title: 'Travel partners', body: 'Publish packages, manage departures and seats, and confirm or decline booking requests.' },
  { title: 'Administrators', body: 'Manage users and destinations, moderate packages and reviews, and watch platform health.' },
]

export default function About() {
  // Counts are computed from the current catalogue, not marketing figures.
  const d = useResource(() => listDestinations({ limit: 100 }), [])
  const p = useResource(() => listPackages({ limit: 100 }), [])
  const stats = [
    { value: d.data?.total ?? '–', label: 'curated destinations' },
    { value: p.data?.total ?? '–', label: 'published packages' },
    { value: p.data ? new Set(p.data.items.map((x) => x.partner._id)).size : '–', label: 'travel partners' },
  ]

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'About' }]}
        title="A calmer way to plan a trip"
        body="Voyara brings destination research, partner packages and day-wise planning into one place, so the trip you imagine is the trip you book."
      />

      <section className="container-page grid gap-12 py-16 md:py-24 lg:grid-cols-2 lg:items-center lg:gap-20">
        <div className="aspect-[5/4] overflow-hidden rounded-[var(--radius-media)]">
          <img src={photo('1539635278303-d4002c07eae3', 1200)} alt="A group of hikers resting on a mountain trail" loading="lazy" className="img-cover" />
        </div>
        <div>
          <h2 className="text-[clamp(1.75rem,3vw,2.4rem)] leading-tight font-semibold">Why we built it</h2>
          <div className="text-body mt-5 space-y-4 text-[16px] leading-8">
            <p>
              Planning a trip usually means a dozen tabs: one for inspiration, one for a tour operator, a spreadsheet for the budget and a notes app for the
              itinerary. None of them know about each other.
            </p>
            <p>
              Voyara is a single workspace for that process. Find a destination, shape each day, choose a partner package, request the booking and
              track what you spend, without copying details between apps.
            </p>
          </div>
          <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-ivory-200 pt-8">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="sr-only">{s.label}</dt>
                <dd>
                  <span className="block font-display text-4xl font-semibold tabular-nums">{s.value}</span>
                  <span className="mt-1 block text-sm text-graphite">{s.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-navy-900 py-16 text-ivory-50 md:py-24">
        <div className="container-page">
          <h2 className="text-[clamp(1.75rem,3vw,2.4rem)] font-semibold">What we hold ourselves to</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {PRINCIPLES.map((p) => (
              <div key={p.title} className="border-t border-gold-500/60 pt-6">
                <h3 className="text-xl font-semibold">{p.title}</h3>
                <p className="mt-2 text-[15px] leading-7 text-ivory-300">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-16 md:py-24">
        <h2 className="text-[clamp(1.75rem,3vw,2.4rem)] font-semibold">One platform, three roles</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {ROLES.map((r) => (
            <div key={r.title} className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-7">
              <h3 className="text-xl font-semibold">{r.title}</h3>
              <p className="text-body mt-2">{r.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-12 rounded-[var(--radius-card)] bg-ivory-100 p-7 text-[15px] leading-7 text-graphite md:p-9">
          <h3 className="font-display text-lg font-semibold text-navy-900">About this project</h3>
          <p className="mt-2 max-w-3xl">
            Voyara is an academic MERN stack project. Bookings use an internal package-based workflow with a clearly labelled demo payment. It does not
            sell real airline or hotel reservations, and no card details are ever collected.
          </p>
        </div>
        <div className="mt-12 flex flex-wrap gap-3">
          <Button to="/register">Create an account</Button>
          <Button to="/register?role=partner" variant="outline">
            Join as a travel partner
          </Button>
        </div>
      </section>
    </>
  )
}
