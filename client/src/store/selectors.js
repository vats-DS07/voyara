// Derived values computed from the demo store (preview mode).
// Your API will return the same derived fields (see API_SPECIFICATION.md).

export const seatsLeft = (dep) => Math.max(0, dep.seatsTotal - dep.seatsBooked)

export function ratingFor(db, packageId) {
  const list = db.reviews.filter((r) => r.package === packageId && r.status === 'approved')
  if (!list.length) return { rating: null, reviewCount: 0 }
  return { rating: Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10, reviewCount: list.length }
}

export function partnerInfo(db, id) {
  const u = db.users.find((x) => x._id === id)
  if (!u) return { _id: id, name: 'Unknown partner' }
  return {
    _id: u._id,
    name: u.partnerProfile?.businessName || u.name,
    city: u.partnerProfile?.city || '',
    since: u.partnerProfile?.since,
    verified: Boolean(u.partnerProfile?.verified),
  }
}

export const destinationBySlug = (db, slug) => db.destinations.find((d) => d.slug === slug)

export function enrichPackage(db, p) {
  const d = destinationBySlug(db, p.destinationSlug)
  return {
    ...p,
    partnerId: p.partner,
    partner: partnerInfo(db, p.partner),
    destination: d ? { _id: d._id, slug: d.slug, name: d.name, country: d.country, bestSeason: d.bestSeason, coordinates: d.coordinates } : null,
    departures: p.departures.map((dep) => ({ ...dep, seatsLeft: seatsLeft(dep) })),
    ...ratingFor(db, p._id),
  }
}

export function destinationRating(db, slug) {
  const ids = db.packages.filter((p) => p.destinationSlug === slug && p.status === 'published').map((p) => p._id)
  const list = db.reviews.filter((r) => ids.includes(r.package) && r.status === 'approved')
  return list.length ? Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10 : null
}

export function enrichDestination(db, d) {
  const published = db.packages.filter((p) => p.destinationSlug === d.slug && p.status === 'published')
  const cheapest = published.length ? Math.min(...published.map((p) => p.pricePerPerson)) : d.startingPrice
  return { ...d, startingPrice: cheapest ?? null, packageCount: published.length, rating: destinationRating(db, d.slug) }
}

export function enrichBooking(db, b) {
  const p = db.packages.find((x) => x._id === b.package)
  const t = db.users.find((u) => u._id === b.traveller)
  const review = db.reviews.find((r) => r.booking === b._id)
  return {
    ...b,
    packageInfo: p
      ? {
          _id: p._id,
          slug: p.slug,
          title: p.title,
          image: p.images[0],
          durationDays: p.durationDays,
          cancellationPolicy: p.cancellationPolicy,
          cancellationTiers: p.cancellationTiers,
          destinationName: destinationBySlug(db, p.destinationSlug)?.name,
        }
      : null,
    travellerInfo: t ? { _id: t._id, name: t.name, email: t.email } : null,
    partnerInfo: partnerInfo(db, b.partner),
    review: review ? { _id: review._id, rating: review.rating, status: review.status } : null,
  }
}

/** Refund % for cancelling `daysBefore` days ahead, from the package tiers. */
export function refundPercent(tiers = [], daysBefore) {
  const sorted = [...tiers].sort((a, b) => b.daysBefore - a.daysBefore)
  for (const t of sorted) if (daysBefore >= t.daysBefore) return t.refundPercent
  return 0
}

export const tripDays = (trip) =>
  Math.max(1, Math.round((new Date(trip.endDate) - new Date(trip.startDate)) / 86400000) + 1)
