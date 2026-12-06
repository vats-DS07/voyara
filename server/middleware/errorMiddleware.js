// Unknown URL → 404 in the standard error shape.
export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` })
}

// Central error handler. Express 5 sends every thrown error (including errors
// in async controllers) here. It always answers { message, errors? }.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = err.status || 500
  let message = err.message || 'Something went wrong.'
  let errors = err.errors

  // Mongoose schema validation failed → 400 with one message per field.
  if (err.name === 'ValidationError') {
    status = 400
    message = 'Check the highlighted fields.'
    errors = Object.fromEntries(Object.entries(err.errors).map(([field, e]) => [field.split('.').pop(), e.message]))
  }

  // A badly formed id such as /trips/abc → treat as "not found".
  if (err.name === 'CastError') {
    status = 404
    message = 'Not found.'
    errors = undefined
  }

  // Unique index clash (duplicate email, slug, reference, saved item…).
  if (err.code === 11000) {
    status = 409
    const field = Object.keys(err.keyValue || {})[0] || 'value'
    message = `That ${field} is already in use.`
    errors = { [field]: `This ${field} is already in use.` }
  }

  // Invalid JSON in the request body.
  if (err.type === 'entity.parse.failed') {
    status = 400
    message = 'The request body is not valid JSON.'
  }

  if (status >= 500) console.error(err)

  const body = { message: status >= 500 && process.env.NODE_ENV === 'production' ? 'Something went wrong on the server.' : message }
  if (errors && typeof errors === 'object') body.errors = errors
  res.status(status).json(body)
}
