// Small checks reused by the controllers' validation functions.

export const text = (value) => (typeof value === 'string' ? value.trim() : '')
export const lengthOf = (value) => text(value).length

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text(value))
export const isPhone = (value) => /^\+?[\d\s-]{8,16}$/.test(text(value))
export const isUrl = (value) => /^https?:\/\/\S+\.\S+/.test(text(value))

/** At least 8 characters with at least one letter and one number. */
export const isStrongPassword = (value) => typeof value === 'string' && value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value)

/** Calendar date written as YYYY-MM-DD (and a real date). */
export const isDateOnly = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime())

export const isTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

/** True when the value is empty ('' / null / undefined). */
export const isBlank = (value) => value === '' || value === null || value === undefined

/** Whole number between min and max (inclusive). Accepts numeric strings from forms. */
export const isIntBetween = (value, min, max) => {
  if (isBlank(value)) return false
  const n = Number(value)
  return Number.isInteger(n) && n >= min && n <= max
}

/** Number ≥ 0 (or blank when optional). */
export const isNonNegative = (value) => !Number.isNaN(Number(value)) && Number(value) >= 0

/** Remove empty strings from a list of strings and trim the rest. */
export const cleanList = (list) => (Array.isArray(list) ? list.map(text).filter(Boolean) : [])
