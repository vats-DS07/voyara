import { useCallback, useState } from 'react'

/**
 * Small form helper.
 *   const form = useForm({ title: '' })
 *   <input {...form.bind('title')} />
 *   form.errors.title
 *   form.applyError(err)  // maps a service error { message, errors } onto fields
 */
export default function useForm(initial) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')

  const setValue = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }))
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e))
    setFormError('')
  }, [])

  const bind = (name, { type } = {}) => ({
    id: `f-${name}`,
    name,
    value: values[name] ?? '',
    checked: type === 'checkbox' ? Boolean(values[name]) : undefined,
    onChange: (e) => setValue(name, type === 'checkbox' ? e.target.checked : e.target.value),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `f-${name}-error` : undefined,
  })

  const applyError = (err) => {
    setErrors(err?.errors || {})
    setFormError(err?.errors ? '' : err?.message || 'Something went wrong. Try again.')
    // Move focus to the first invalid field.
    requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus())
  }

  const reset = (next = initial) => {
    setValues(next)
    setErrors({})
    setFormError('')
  }

  return { values, setValues, setValue, errors, setErrors, formError, setFormError, bind, applyError, reset }
}
