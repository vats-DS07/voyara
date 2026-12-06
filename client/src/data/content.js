// Editorial content for the public website.
// Testimonials are illustrative sample stories and are labelled as such
// in the interface — real reviews will come from the Review collection.

export const testimonials = [
  {
    id: 't1',
    name: 'Ananya R.',
    trip: 'Backwaters & Ayurveda',
    quote:
      'I planned the whole week day by day before we left, so on the houseboat there was nothing to decide except when to nap.',
  },
  {
    id: 't2',
    name: 'Kabir & Meher',
    trip: 'Caldera Escape',
    quote:
      'Seeing the price for two of us, the cancellation terms and the exact departure date on one screen is what made us book.',
  },
  {
    id: 't3',
    name: 'Daniel O.',
    trip: 'Ladakh High Passes',
    quote:
      'The itinerary builder let me add an extra acclimatisation day and the budget view showed me what that would cost.',
  },
]

// Short planning tips shown on the home page. Each one links to its destination page
// (there is no separate article page, so no reading time is shown).
export const articles = [
  {
    id: 'a1',
    title: 'Planning a first trip to Japan in maple season',
    excerpt: 'When the colours peak in Kyoto, how to beat the crowds at the famous temples, and the quieter ones worth the detour.',
    image: '1528360983277-13d401cdc186',
    destinationSlug: 'kyoto',
  },
  {
    id: 'a2',
    title: 'How to pace a high-altitude trip',
    excerpt: 'Why the first two days in Leh matter most, and how to build rest into an itinerary without losing momentum.',
    image: '1519681393784-d120267933ba',
    destinationSlug: 'ladakh',
  },
  {
    id: 'a3',
    title: 'Packing light for ten days in Europe',
    excerpt: 'A carry-on list that works from the Swiss Alps to the Aegean.',
    image: '1488646953014-85cb44e25828',
    destinationSlug: 'lauterbrunnen',
  },
]

export const reasons = [
  {
    icon: 'CalendarRange',
    title: 'Plan every day, not just the dates',
    body: 'Build a day-wise itinerary with activities, places and notes, and reorder it as plans change.',
  },
  {
    icon: 'BadgeCheck',
    title: 'Packages from vetted partners',
    body: 'Each travel partner is reviewed before their packages go live, and every listing shows its partner.',
  },
  {
    icon: 'Receipt',
    title: 'The full price, up front',
    body: 'See the per-person price, the total for your group and the cancellation terms before you request a booking.',
  },
  {
    icon: 'Wallet',
    title: 'A budget that keeps up',
    body: 'Set a trip budget and log expenses as you go, so you always know what is left.',
  },
]

export const steps = [
  { title: 'Find a place', body: 'Browse destinations by mood, season or region and save the ones that catch your eye.' },
  { title: 'Shape the trip', body: 'Pick dates and travellers, then lay out each day with activities and notes.' },
  { title: 'Request a booking', body: 'Choose a partner package and departure. The partner confirms your request.' },
  { title: 'Travel and track', body: 'Keep your booking reference, budget and itinerary in one place on the road.' },
]
