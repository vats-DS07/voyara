// Read page/limit from the query string with safe defaults.
export function getPaging(query, defaultLimit = 10) {
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || defaultLimit))
  const page = Math.max(1, parseInt(query.page, 10) || 1)
  return { page, limit, skip: (page - 1) * limit }
}

/** Send a paginated list in the shape the React app expects. */
export function sendList(res, items, { page, limit, total }, extra = {}) {
  const totalPages = Math.max(1, Math.ceil(total / limit))
  res.json({ data: items, page, limit, total, totalPages, ...extra })
}

/** Paginate an array that was already filtered/sorted in JavaScript. */
export function paginateArray(items, query, defaultLimit = 10) {
  const { page, limit } = getPaging(query, defaultLimit)
  const totalPages = Math.max(1, Math.ceil(items.length / limit))
  const current = Math.min(page, totalPages)
  return {
    items: items.slice((current - 1) * limit, current * limit),
    page: current,
    limit,
    total: items.length,
  }
}

/** Escape user text before putting it into a regular expression search. */
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Case-insensitive "contains" search for a query string, or null when empty. */
export const searchRegex = (q) => {
  const term = typeof q === 'string' ? q.trim() : ''
  return term ? new RegExp(escapeRegex(term), 'i') : null
}
