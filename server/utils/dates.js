// Date helpers. Calendar dates (trip days, departures, expenses) are stored as
// 'YYYY-MM-DD' strings so they never shift with time zones, and strings in this
// format compare correctly with < and >.

export const todayISO = () => new Date().toISOString().slice(0, 10)

export const isPast = (date) => String(date).slice(0, 10) < todayISO()

/** Whole days from today until the date (negative if it has passed). */
export const daysUntil = (date) => Math.ceil((new Date(String(date).slice(0, 10)) - new Date(todayISO())) / 86400000)

/** Number of days in a trip, counting both the first and last day. */
export const tripLength = (startDate, endDate) =>
  Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1)

/** Add days to a YYYY-MM-DD date and return YYYY-MM-DD. */
export const addDays = (date, days) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** The last n months as ['2026-07', …, '2026-12'] for dashboard charts. */
export const lastMonths = (n) => {
  const out = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return out
}

export const monthKey = (date) => new Date(date).toISOString().slice(0, 7)
