// Shared formatting helpers. Keep display logic here so every page
// formats money, dates and counts the same way.

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export const formatPrice = (amount) => inr.format(amount ?? 0)

export const formatDate = (value, opts = {}) =>
  new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...opts,
  })

export const formatShortDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

export const plural = (n, word, pluralWord = `${word}s`) =>
  `${n} ${n === 1 ? word : pluralWord}`

export const addDays = (value, days) => {
  const d = new Date(value)
  d.setDate(d.getDate() + days)
  return d
}

// Image helper. Accepts either an Unsplash photo id (seed data, e.g.
// "1570077188670-e3a8d69ac5ff") or a full image URL from your API
// (e.g. a Cloudinary upload). Unsplash photos are free to use under the
// Unsplash licence; the width keeps payloads small.
export const photo = (idOrUrl, width = 1200) => {
  if (!idOrUrl) return ''
  if (/^(https?:)?\/\//.test(idOrUrl) || idOrUrl.startsWith('data:') || idOrUrl.startsWith('/')) return idOrUrl
  return `https://images.unsplash.com/photo-${idOrUrl}?auto=format&fit=crop&w=${width}&q=78`
}

/** 'YYYY-MM-DD' from a date-only string or an ISO timestamp (for <input type="date">). */
export const dateOnly = (value) => (value ? String(value).slice(0, 10) : '')
