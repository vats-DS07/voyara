// Create an error that the error handler turns into a JSON response.
//   throw httpError(404, 'Trip not found.')
//   throw httpError(400, 'Check the highlighted fields.', { title: 'Enter a title.' })
// `errors` maps form field names to messages; the React forms show them under each input.
export default function httpError(status, message, errors) {
  const err = new Error(message)
  err.status = status
  if (errors) err.errors = errors
  return err
}

/** Throw a 400 if the errors object has any entries. */
export function throwIfErrors(errors, message = 'Check the highlighted fields.') {
  if (Object.keys(errors).length) throw httpError(400, message, errors)
}
