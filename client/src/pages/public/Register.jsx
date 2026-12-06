import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Compass, Building2, Check } from 'lucide-react'
import AuthLayout from '../../components/layout/AuthLayout'
import Button from '../../components/ui/Button'
import PasswordInput from '../../components/ui/PasswordInput'
import { Field } from '../../components/ui'
import { useAuth, ROLE_HOME } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { safeRedirect } from '../../lib/redirect'

const ROLES = [
  { id: 'traveller', label: 'Traveller', body: 'Plan trips and book packages', icon: Compass },
  { id: 'partner', label: 'Travel partner', body: 'List and manage packages', icon: Building2 },
]

const RULES = [
  { test: (p) => p.length >= 8, label: 'At least 8 characters' },
  { test: (p) => /[A-Za-z]/.test(p) && /\d/.test(p), label: 'A letter and a number' },
]

export default function Register() {
  const { register } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [values, setValues] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    role: params.get('role') === 'partner' ? 'partner' : 'traveller',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (k) => (e) => {
    setValues((v) => ({ ...v, [k]: e.target.value }))
    setErrors((x) => ({ ...x, [k]: undefined }))
    setFormError('')
  }

  const validate = () => {
    const e = {}
    if (values.name.trim().length < 2) e.name = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim())) e.email = 'Enter a valid email address.'
    if (!RULES.every((r) => r.test(values.password))) e.password = 'Use at least 8 characters with a letter and a number.'
    if (values.confirm !== values.password || !values.confirm) e.confirm = 'Passwords do not match.'
    return e
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) return
    setLoading(true)
    try {
      const user = await register({ name: values.name, email: values.email, password: values.password, role: values.role })
      notify(`Account created. Welcome to Voyara, ${user.name.split(' ')[0]}.`, 'success')
      navigate(params.get('redirect') ? safeRedirect(params.get('redirect')) : ROLE_HOME[user.role], { replace: true })
    } catch (err) {
      setFormError(err.message || 'Registration failed. Try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      body="Free to join. Choose how you will use Voyara."
      image="1530122037265-a5f1f91d3b99"
      caption="Lauterbrunnen valley, Switzerland"
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        {formError && (
          <p role="alert" className="rounded-[var(--radius-control)] bg-danger-50 px-4 py-3 text-sm text-danger-500">
            {formError}{' '}
            {formError.includes('Sign in') && (
              <Link to="/login" className="font-semibold underline">
                Go to sign in
              </Link>
            )}
          </p>
        )}

        <fieldset>
          <legend className="field-label">I am joining as</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLES.map(({ id, label, body, icon: Icon }) => {
              const active = values.role === id
              return (
                <label
                  key={id}
                  className={`relative cursor-pointer rounded-[var(--radius-control)] border p-4 transition-colors ${
                    active ? 'border-navy-900 bg-white ring-1 ring-navy-900' : 'border-ivory-300 bg-white hover:border-navy-600'
                  }`}
                >
                  <input type="radio" name="role" value={id} checked={active} onChange={set('role')} className="sr-only" />
                  <Icon className={`size-5 ${active ? 'text-gold-600' : 'text-mist'}`} aria-hidden />
                  <span className="mt-2 block font-display text-[15px] font-semibold text-navy-900">{label}</span>
                  <span className="block text-xs leading-5 text-mist">{body}</span>
                  {active && <Check className="absolute top-3 right-3 size-4 text-navy-900" aria-hidden />}
                </label>
              )
            })}
          </div>
        </fieldset>

        <Field id="reg-name" label={values.role === 'partner' ? 'Business or contact name' : 'Full name'} error={errors.name}>
          <input id="reg-name" className="field-input" autoComplete="name" value={values.name} onChange={set('name')} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'reg-name-error' : undefined} />
        </Field>
        <Field id="reg-email" label="Email" error={errors.email}>
          <input id="reg-email" type="email" className="field-input" autoComplete="email" value={values.email} onChange={set('email')} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'reg-email-error' : undefined} />
        </Field>
        <Field id="reg-password" label="Password" error={errors.password}>
          <PasswordInput id="reg-password" autoComplete="new-password" value={values.password} onChange={set('password')} aria-invalid={Boolean(errors.password)} aria-describedby="reg-password-rules" />
        </Field>
        <ul id="reg-password-rules" className="-mt-2 flex flex-wrap gap-x-5 gap-y-1">
          {RULES.map((r) => {
            const ok = r.test(values.password)
            return (
              <li key={r.label} className={`flex items-center gap-1.5 text-xs ${ok ? 'text-teal-600' : 'text-mist'}`}>
                <Check className={`size-3.5 ${ok ? '' : 'opacity-30'}`} aria-hidden /> {r.label}
              </li>
            )
          })}
        </ul>
        <Field id="reg-confirm" label="Confirm password" error={errors.confirm}>
          <PasswordInput id="reg-confirm" autoComplete="new-password" value={values.confirm} onChange={set('confirm')} aria-invalid={Boolean(errors.confirm)} aria-describedby={errors.confirm ? 'reg-confirm-error' : undefined} />
        </Field>

        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </Button>
        <p className="text-center text-xs leading-5 text-mist">Administrator accounts are created by the Voyara team, not through this form.</p>
      </form>

      <p className="mt-6 text-center text-sm text-graphite">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-navy-900 hover:text-gold-700">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
