// ------------------------------------------------------------------
// DEMO SEED DATA — frontend preview mode only.
//
// Builds the initial contents of the browser demo store. Field names
// follow docs/DATABASE_DESIGN.md so the same shapes come from your API
// later. All people, partners, bookings and reviews are fictional.
// Passwords are kept in plain text here ONLY because this is a browser
// demo; your backend must store bcrypt hashes.
// ------------------------------------------------------------------
import { destinations as baseDestinations } from '../data/destinations'
import { packages as basePackages, partners as basePartners } from '../data/packages'

export const DEMO_PASSWORD = 'Voyara@123'

// Structured cancellation rules per package (days before departure → refund %).
const TIERS = {
  k01: [30, 14, 50], k02: [45, 21, 50], k03: [30, 14, 50], k04: [21, 7, 50], k05: [45, 21, 25],
  k06: [14, 7, 50], k07: [14, 7, 50], k08: [21, 10, 50], k09: [21, 7, 50], k10: [30, 14, 50],
}
const tiers = ([full, partial, pct]) => [
  { daysBefore: full, refundPercent: 100 },
  { daysBefore: partial, refundPercent: pct },
]

// One past departure per package so completed trips and reviews exist.
const PAST = {
  k01: '2026-09-20', k02: '2026-10-25', k03: '2026-08-16', k04: '2026-09-06', k05: '2026-11-08',
  k06: '2026-10-18', k07: '2026-10-04', k08: '2026-08-30', k09: '2026-10-11', k10: '2026-09-13',
}

const at = (iso) => new Date(iso).toISOString()

// Deterministic 4-character code without look-alike characters (0/O, 1/I).
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const code = (num) => Array.from({ length: 4 }, (_, i) => ALPHABET[Math.floor(num / 32 ** i) % 32]).join('')

function buildUsers() {
  const partnerEmails = { p01: 'partner@voyara.demo', p02: 'northbound@voyara.demo', p03: 'saffron@voyara.demo', p04: 'tidewater@voyara.demo' }
  const partners = basePartners.map((p) => ({
    _id: p._id,
    name: p.name,
    email: partnerEmails[p._id],
    password: DEMO_PASSWORD,
    role: 'partner',
    status: 'active',
    phone: '+91 98000 0000' + p._id.slice(-1),
    partnerProfile: {
      businessName: p.name,
      city: p.city,
      since: p.since,
      verified: true,
      website: '',
      description: `${p.name} designs small-group trips with local guides.`,
    },
    createdAt: at(`${p.since}-03-01`),
  }))
  return [
    {
      _id: 'u-traveller',
      name: 'Aarav Mehta',
      email: 'traveller@voyara.demo',
      password: DEMO_PASSWORD,
      role: 'traveller',
      status: 'active',
      phone: '+91 98765 43210',
      interests: ['mountains', 'heritage'],
      savedTravellers: [
        { _id: 'st1', fullName: 'Aarav Mehta', age: 29 },
        { _id: 'st2', fullName: 'Isha Mehta', age: 27 },
      ],
      createdAt: at('2026-03-12'),
    },
    { _id: 'u-meera', name: 'Meera Iyer', email: 'meera@voyara.demo', password: DEMO_PASSWORD, role: 'traveller', status: 'active', interests: ['beaches'], savedTravellers: [], createdAt: at('2026-05-02') },
    { _id: 'u-daniel', name: 'Daniel Okafor', email: 'daniel@voyara.demo', password: DEMO_PASSWORD, role: 'traveller', status: 'active', interests: ['adventure'], savedTravellers: [], createdAt: at('2026-06-18') },
    { _id: 'u-ritu', name: 'Ritu Sharma', email: 'ritu@voyara.demo', password: DEMO_PASSWORD, role: 'traveller', status: 'suspended', interests: [], savedTravellers: [], createdAt: at('2026-07-21') },
    ...partners,
    {
      _id: 'p05',
      name: 'Monsoon Routes',
      email: 'monsoon@voyara.demo',
      password: DEMO_PASSWORD,
      role: 'partner',
      status: 'active',
      partnerProfile: { businessName: 'Monsoon Routes', city: 'Goa', since: 2024, verified: false, website: '', description: 'Coastal and Western Ghats trips.' },
      createdAt: at('2026-11-20'),
    },
    { _id: 'u-admin', name: 'Voyara Admin', email: 'admin@voyara.demo', password: DEMO_PASSWORD, role: 'admin', status: 'active', createdAt: at('2026-01-05') },
  ]
}

function buildPackages() {
  const list = basePackages.map(({ rating: _r, reviewCount: _c, ...p }) => ({
    ...p,
    partner: p.partnerId,
    status: 'published',
    cancellationTiers: tiers(TIERS[p._id]),
    departures: [
      { id: `${p._id}-past`, startDate: PAST[p._id], seatsTotal: p.maxGroupSize, seatsBooked: Math.min(p.maxGroupSize, 6), isOpen: false },
      ...p.departures.map((d) => ({ ...d, isOpen: true })),
    ],
    createdAt: at('2026-02-01'),
  }))
  // A package waiting for admin review, and a draft, so moderation can be demonstrated.
  list.push({
    _id: 'k11',
    slug: 'venice-lagoon-weekend',
    title: 'Venice & the Lagoon Islands',
    destinationSlug: 'venice',
    partnerId: 'p01',
    partner: 'p01',
    category: 'heritage',
    durationDays: 4,
    pricePerPerson: 132000,
    maxGroupSize: 10,
    summary: 'Three nights in a canal-side palazzo with a private boat day to Murano, Burano and Torcello.',
    inclusions: ['3 nights in a canal-side palazzo', 'Daily breakfast', 'Private lagoon boat day', 'Cicchetti walking tour'],
    exclusions: ['International flights', 'Most meals', 'Travel insurance'],
    itinerary: [
      { day: 1, title: 'Arrive by water taxi', description: 'Check in near the Rialto; evening cicchetti walk.' },
      { day: 2, title: 'Lagoon islands', description: 'Private boat to Murano glassworks, Burano and Torcello.' },
      { day: 3, title: 'Quiet Venice', description: 'Cannaregio and Castello on foot, gondola at dusk.' },
      { day: 4, title: 'Departure', description: 'Water taxi to the airport.' },
    ],
    departures: [{ id: 'k11-a', startDate: '2027-05-06', seatsTotal: 10, seatsBooked: 0, isOpen: true }],
    cancellationPolicy: 'Full refund up to 30 days before departure. 50% refund between 30 and 14 days. No refund within 14 days.',
    cancellationTiers: tiers([30, 14, 50]),
    images: ['1523906834658-6e24ef2386f9'],
    featured: false,
    status: 'pending_review',
    createdAt: at('2026-11-28'),
  })
  list.push({
    _id: 'k12',
    slug: 'goa-hinterland-draft',
    title: 'Goa Hinterland Trails',
    destinationSlug: 'kerala-backwaters',
    partnerId: 'p05',
    partner: 'p05',
    category: 'wellness',
    durationDays: 4,
    pricePerPerson: 36000,
    maxGroupSize: 12,
    summary: 'Spice farms, waterfalls and quiet beaches away from the crowds.',
    inclusions: ['3 nights in a heritage home', 'Breakfast'],
    exclusions: ['Flights'],
    itinerary: [1, 2, 3, 4].map((d) => ({ day: d, title: `Day ${d}`, description: 'To be finalised.' })),
    departures: [],
    cancellationPolicy: 'Full refund up to 14 days before departure. 50% refund between 14 and 7 days. No refund within 7 days.',
    cancellationTiers: tiers([14, 7, 50]),
    images: ['1593693397690-362cb9666fc2'],
    featured: false,
    status: 'draft',
    createdAt: at('2026-12-01'),
  })
  return list
}

// Completed bookings + reviews from demo travellers (gives packages real, computed ratings).
const REVIEWS = [
  ['k01', 'u-meera', 5, 'Worth every minute of the catamaran day', 'The cave suite was quiet and the sunset spot on day one was perfect. The winery evening was the surprise highlight.'],
  ['k01', 'u-daniel', 4, 'Beautiful, but book dinners early', 'Everything included ran on time. Oia restaurants fill up fast, so reserve dinners as soon as you arrive.'],
  ['k02', 'u-meera', 5, 'The tea ceremony was unforgettable', 'Staying in the machiya made Kyoto feel like home. The early Higashiyama walk beat every crowd.'],
  ['k03', 'u-daniel', 5, 'Train views all the way', 'The travel pass made the free day easy. Mürren was the best part of the trip.'],
  ['k03', 'u-meera', 4, 'Great pacing', 'Good balance between guided days and free time. Bring layers for the Jungfraujoch.'],
  ['k04', 'u-daniel', 4, 'Yoga mornings, beach afternoons', 'Ubud villas were lovely. Uluwatu was busier than expected but the Kecak dance made up for it.'],
  ['k05', 'u-meera', 5, 'The sandbank dinner', 'Seaplane, reef, turtles. Exactly as described and the staff were wonderful.'],
  ['k06', 'u-daniel', 5, 'Havelis full of character', 'The guides in Jaipur knew every story. Sunrise at the Taj was worth the early start.'],
  ['k06', 'u-meera', 4, 'Well organised circuit', 'Long drives on day four, but the stepwell stop broke it up nicely.'],
  ['k08', 'u-daniel', 5, 'Acclimatisation done right', 'The rest day in Leh made all the difference. Pangong at sunrise is unreal.'],
  ['k09', 'u-traveller', 5, 'Balloon flight at dawn', 'Pickup was on time and the cave hotel was spotless. The Rose Valley hike was a great add-on.'],
  ['k09', 'u-meera', 4, 'Magical landscapes', 'Balloon flight was moved by a day due to wind, but the partner handled it well.'],
  ['k10', 'u-meera', 5, 'Hut-to-hut is the way to see the Dolomites', 'Guide was patient and knowledgeable; luggage transfer made it easy.'],
]

function buildBookingsAndReviews(pkgs) {
  const byId = Object.fromEntries(pkgs.map((p) => [p._id, p]))
  const party = { 'u-traveller': ['Aarav Mehta', 'Isha Mehta'], 'u-meera': ['Meera Iyer', 'Arjun Iyer'], 'u-daniel': ['Daniel Okafor', 'Ada Okafor'] }
  const bookings = []
  const reviews = []
  let n = 100

  const make = ({ pkgId, traveller, departureId, count, status, payment = 'paid', createdAt, extra = {} }) => {
    const p = byId[pkgId]
    const dep = p.departures.find((d) => d.id === departureId)
    n += 1
    const ref = `VYR-${code(n * 7919)}-${code(n * 104729)}`
    const b = {
      _id: `b-${n}`,
      reference: ref,
      traveller,
      package: pkgId,
      partner: p.partner,
      departureId,
      departureDate: dep.startDate,
      travellersCount: count,
      travellerDetails: Array.from({ length: count }, (_, i) => ({ fullName: party[traveller][i] || `Companion ${i}`, age: [29, 27, 34][i] ?? 30 })),
      contact: { email: traveller === 'u-traveller' ? 'traveller@voyara.demo' : `${traveller.slice(2)}@voyara.demo`, phone: '+91 98765 43210' },
      pricePerPerson: p.pricePerPerson,
      totalAmount: p.pricePerPerson * count,
      status,
      payment:
        payment === 'paid'
          ? { status: 'paid', method: 'MOCK', transactionId: `MOCK-${ref.slice(4)}`, paidAt: createdAt }
          : { status: 'unpaid', method: 'MOCK' },
      statusHistory: [{ status: 'pending_payment', at: createdAt, by: traveller }],
      createdAt,
      ...extra,
    }
    if (payment === 'paid') b.statusHistory.push({ status: 'requested', at: createdAt, by: traveller })
    if (['confirmed', 'completed', 'cancellation_requested'].includes(status)) b.statusHistory.push({ status: 'confirmed', at: createdAt, by: p.partner })
    if (status === 'completed') b.statusHistory.push({ status: 'completed', at: at(dep.startDate), by: 'u-admin' })
    if (status === 'cancellation_requested') b.statusHistory.push({ status, at: createdAt, by: traveller })
    bookings.push(b)
    return b
  }

  REVIEWS.forEach(([pkgId, traveller, rating, title, comment], i) => {
    const b = make({ pkgId, traveller, departureId: `${pkgId}-past`, count: 2, status: 'completed', createdAt: at(`2026-0${(i % 6) + 2}-1${i % 9}`) })
    reviews.push({
      _id: `r-${i + 1}`,
      booking: b._id,
      traveller,
      package: pkgId,
      rating,
      title,
      comment,
      status: 'approved',
      partnerReply: i === 0 ? 'Thank you, Meera — we will pass this on to the winery team.' : '',
      createdAt: at(`2026-11-${String(10 + (i % 15)).padStart(2, '0')}`),
    })
  })

  // Aarav's completed Kerala trip — not reviewed yet (eligible to review).
  make({ pkgId: 'k07', traveller: 'u-traveller', departureId: 'k07-past', count: 2, status: 'completed', createdAt: at('2026-08-22') })
  // Upcoming, confirmed — can request cancellation.
  make({ pkgId: 'k01', traveller: 'u-traveller', departureId: 'k01-a', count: 2, status: 'confirmed', createdAt: at('2026-11-02') })
  // Paid, awaiting the partner (Aurelia Journeys = partner demo account).
  make({ pkgId: 'k03', traveller: 'u-traveller', departureId: 'k03-a', count: 2, status: 'requested', createdAt: at('2026-12-01') })
  // Created but not paid yet.
  make({ pkgId: 'k06', traveller: 'u-traveller', departureId: 'k06-b', count: 2, status: 'pending_payment', payment: 'unpaid', createdAt: at('2026-12-04') })
  // Other travellers' bookings on the partner demo account's packages.
  make({ pkgId: 'k09', traveller: 'u-meera', departureId: 'k09-a', count: 2, status: 'requested', createdAt: at('2026-12-03') })
  make({
    pkgId: 'k01',
    traveller: 'u-daniel',
    departureId: 'k01-b',
    count: 2,
    status: 'cancellation_requested',
    createdAt: at('2026-10-15'),
    extra: { cancellation: { requestedAt: at('2026-12-02'), reason: 'Work commitments moved my leave dates.', refundPercent: 100 } },
  })
  make({ pkgId: 'k02', traveller: 'u-meera', departureId: 'k02-a', count: 2, status: 'confirmed', createdAt: at('2026-11-18') })

  return { bookings, reviews }
}

function buildTrips() {
  const trips = [
    {
      _id: 't-kyoto',
      traveller: 'u-traveller',
      title: 'Kyoto in maple season',
      destination: 'kyoto',
      startDate: '2027-11-14',
      endDate: '2027-11-18',
      travellers: 2,
      budget: 450000,
      notes: 'Book the tea ceremony two weeks ahead. Pack comfortable walking shoes.',
      status: 'planning',
      booking: null,
      createdAt: at('2026-11-20'),
    },
    {
      _id: 't-santorini',
      traveller: 'u-traveller',
      title: 'Santorini anniversary',
      destination: 'santorini',
      startDate: '2027-04-18',
      endDate: '2027-04-22',
      travellers: 2,
      budget: 400000,
      notes: 'Caldera Escape booked with Aurelia Journeys.',
      status: 'booked',
      booking: null, // linked after bookings are built
      createdAt: at('2026-11-02'),
    },
    {
      _id: 't-kerala',
      traveller: 'u-traveller',
      title: 'Slow week in Kerala',
      destination: 'kerala-backwaters',
      startDate: '2026-10-04',
      endDate: '2026-10-08',
      travellers: 2,
      budget: 120000,
      notes: '',
      status: 'completed',
      booking: null,
      createdAt: at('2026-08-20'),
    },
  ]
  const item = (trip, day, order, title, type, place, lat, lng, startTime, cost, notes = '') => ({
    _id: `i-${trip}-${day}-${order}`,
    trip,
    day,
    order,
    title,
    type,
    location: place ? { name: place, lat, lng } : null,
    startTime,
    durationMinutes: 120,
    estimatedCost: cost,
    notes,
  })
  const items = [
    item('t-kyoto', 1, 0, 'Arrive and check in', 'stay', 'Gion machiya', 35.0037, 135.7788, '15:00', 0),
    item('t-kyoto', 1, 1, 'Dinner on Pontocho alley', 'food', 'Pontocho', 35.0052, 135.7707, '19:30', 9000),
    item('t-kyoto', 2, 0, 'Kiyomizu-dera before the crowds', 'sightseeing', 'Kiyomizu-dera', 34.9949, 135.785, '07:00', 800, 'Enter by the Niomon gate.'),
    item('t-kyoto', 2, 1, 'Sannenzaka and Ninenzaka lanes', 'activity', 'Sannenzaka', 34.9963, 135.781, '09:30', 0),
    item('t-kyoto', 2, 2, 'Tea ceremony', 'activity', 'Camellia Garden', 34.9979, 135.7804, '14:00', 8000, 'Reservation confirmed for 2.'),
    item('t-kyoto', 3, 0, 'Arashiyama bamboo grove', 'sightseeing', 'Arashiyama', 35.017, 135.6713, '07:30', 0),
    item('t-kyoto', 3, 1, 'Tenryu-ji garden', 'sightseeing', 'Tenryu-ji', 35.0158, 135.6738, '10:00', 1000),
    item('t-kyoto', 4, 0, 'Day trip to Nara', 'transport', 'Nara Park', 34.685, 135.843, '09:00', 3000),
    item('t-kyoto', 5, 0, 'Fushimi Inari at golden hour', 'sightseeing', 'Fushimi Inari Taisha', 34.9671, 135.7727, '16:00', 0),
    item('t-santorini', 1, 0, 'Sunset at Oia castle', 'sightseeing', 'Oia', 36.4618, 25.3753, '19:00', 0),
    item('t-santorini', 2, 0, 'Catamaran cruise', 'activity', 'Ammoudi Bay', 36.4628, 25.3727, '10:00', 0, 'Included in package.'),
    item('t-santorini', 3, 0, 'Akrotiri excavations', 'sightseeing', 'Akrotiri', 36.3517, 25.4036, '09:00', 2400),
    item('t-kerala', 1, 0, 'Fort Kochi heritage walk', 'sightseeing', 'Fort Kochi', 9.9658, 76.2421, '16:00', 0),
    item('t-kerala', 2, 0, 'Board the houseboat', 'stay', 'Alleppey', 9.4981, 76.3388, '12:00', 0),
  ]
  const expense = (id, trip, title, category, amount, date) => ({ _id: id, trip, traveller: 'u-traveller', title, category, amount, date, notes: '', createdAt: at(date) })
  const expenses = [
    expense('e1', 't-kerala', 'Flights to Kochi', 'transport', 18400, '2026-09-10'),
    expense('e2', 't-kerala', 'Backwaters & Ayurveda package', 'stay', 92000, '2026-08-22'),
    expense('e3', 't-kerala', 'Seafood dinner, Fort Kochi', 'food', 3200, '2026-10-04'),
    expense('e4', 't-kerala', 'Spice market', 'shopping', 4100, '2026-10-07'),
    expense('e5', 't-kerala', 'Kathakali show', 'activities', 1500, '2026-10-05'),
    expense('e6', 't-santorini', 'Caldera Escape package', 'stay', 328000, '2026-11-02'),
    expense('e7', 't-santorini', 'Flights to Athens (deposit)', 'transport', 42000, '2026-11-10'),
  ]
  return { trips, items, expenses }
}

function buildNotifications() {
  const n = (id, recipient, type, title, message, link, isRead, createdAt) => ({ _id: id, recipient, type, title, message, link, isRead, createdAt: at(createdAt) })
  return [
    n('n1', 'u-traveller', 'booking_requested', 'Booking request sent', 'Alpine Valleys by Rail — waiting for Aurelia Journeys to confirm.', '/traveller/bookings', false, '2026-12-01T10:00'),
    n('n2', 'u-traveller', 'booking_confirmed', 'Booking confirmed', 'Caldera Escape on 18 Apr 2027 is confirmed.', '/traveller/bookings', true, '2026-11-03T09:00'),
    n('n3', 'u-traveller', 'system', 'Review your Kerala trip', 'Your Backwaters & Ayurveda trip is complete. Share how it went.', '/traveller/reviews', false, '2026-10-09T12:00'),
    n('n4', 'p01', 'booking_requested', 'New booking request', 'Aarav Mehta requested Alpine Valleys by Rail for 2 travellers.', '/partner/bookings', false, '2026-12-01T10:00'),
    n('n5', 'p01', 'booking_requested', 'New booking request', 'Meera Iyer requested Cappadocia at First Light for 2 travellers.', '/partner/bookings', false, '2026-12-03T16:00'),
    n('n6', 'p01', 'cancellation_requested', 'Cancellation requested', 'Daniel Okafor asked to cancel Caldera Escape (16 May 2027).', '/partner/bookings', false, '2026-12-02T11:00'),
    n('n7', 'u-admin', 'system', 'Package awaiting review', 'Venice & the Lagoon Islands was submitted by Aurelia Journeys.', '/admin/packages', false, '2026-11-28T08:00'),
    n('n8', 'u-admin', 'system', 'New partner registered', 'Monsoon Routes is waiting for verification.', '/admin/users', false, '2026-11-20T08:00'),
  ]
}

export function createSeed() {
  const users = buildUsers()
  const packages = buildPackages()
  const { bookings, reviews } = buildBookingsAndReviews(packages)
  const { trips, items, expenses } = buildTrips()
  const santoriniBooking = bookings.find((b) => b.traveller === 'u-traveller' && b.package === 'k01')
  trips.find((t) => t._id === 't-santorini').booking = santoriniBooking._id
  trips.find((t) => t._id === 't-kerala').booking = bookings.find((b) => b.traveller === 'u-traveller' && b.package === 'k07')._id

  return {
    schemaVersion: 3,
    seededAt: new Date().toISOString(),
    users,
    destinations: baseDestinations.map(({ rating: _r, ...d }) => ({ ...d, isActive: true, createdAt: at('2026-01-10') })),
    packages,
    bookings,
    reviews,
    trips,
    itineraryItems: items,
    expenses,
    saved: [
      { _id: 's1', user: 'u-traveller', itemType: 'destination', item: 'd13' },
      { _id: 's2', user: 'u-traveller', itemType: 'destination', item: 'd10' },
      { _id: 's3', user: 'u-traveller', itemType: 'package', item: 'k10' },
    ],
    notifications: buildNotifications(),
    activity: [],
    settings: { platformName: 'Voyara', supportEmail: 'hello@voyara.demo', maintenanceMode: false, allowPartnerSignups: true },
    newsletter: [],
    messages: [],
  }
}
