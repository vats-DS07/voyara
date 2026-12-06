import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Info } from 'lucide-react'
import AuthLayout from '../../components/layout/AuthLayout'
import Button from '../../components/ui/Button'
import PasswordInput from '../../components/ui/PasswordInput'
import { Field } from '../../components/ui'
import { useAuth, ROLE_HOME } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { DEMO_ACCOUNTS } from '../../services/authService'
import { USE_MOCK } from '../../services/api'
import { safeRedirect } from '../../lib/redirect'


export default function Login() {
  const { login } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (k) => (e) => {
    setValues((v) => ({ ...v, [k]: e.target.value }))
    setErrors((x) => ({ ...x, [k]: undefined }))
    setFormError('')
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim())) found.email = 'Enter the email you registered with.'
    if (!values.password) found.password = 'Enter your password.'
    setErrors(found)
    if (Object.keys(found).length) return

    setLoading(true)
    try {
      const user = await login(values)
      notify(`Welcome back, ${user.name.split(' ')[0]}.`, 'success')
      navigate(params.get('redirect') ? safeRedirect(params.get('redirect')) : ROLE_HOME[user.role], { replace: true })
    } catch (err) {
      setFormError(err.message || 'Sign in failed. Try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Welcome back" body="Sign in to see your trips, bookings and saved places." caption="Lago di Braies, the Dolomites">
      <form onSubmit={submit} noValidate className="space-y-5">
        {formError && (
          <p role="alert" className="rounded-[var(--radius-control)] bg-danger-50 px-4 py-3 text-sm text-danger-500">
            {formError}
          </p>
        )}
        <Field id="login-email" label="Email" error={errors.email}>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            className="field-input"
            value={values.email}
            onChange={set('email')}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
          />
        </Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="text-sm font-medium text-navy-800">
              Password
            </label>
            <Link to="/forgot-password" className="text-sm font-medium text-teal-600 hover:text-teal-700">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            value={values.password}
            onChange={set('password')}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
          />
          {errors.password && (
            <p id="login-password-error" className="mt-1.5 text-sm text-danger-500">
              {errors.password}
            </p>
          )}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-graphite">
        New to Voyara?{' '}
        <Link to={`/register${params.get('redirect') ? `?redirect=${encodeURIComponent(params.get('redirect'))}` : ''}`} className="font-semibold text-navy-900 hover:text-gold-700">
          Create an account
        </Link>
      </p>

      <div className="mt-10 rounded-[var(--radius-card)] border border-ivory-300 bg-white p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
            <Info className="size-4 text-teal-500" aria-hidden /> {USE_MOCK ? 'Preview mode demo accounts' : 'Demo accounts'}
          </p>
          <p className="mt-1 text-xs leading-5 text-mist">
            {USE_MOCK ? 'The backend is not connected yet. Pick an account to fill the form.' : 'Created by the seed script for demonstrations. Pick an account to fill the form.'}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.email}
                type="button"
                onClick={() => {
                  setValues({ email: a.email, password: a.password })
                  setErrors({})
                  setFormError('')
                }}
                className="rounded-lg border border-ivory-300 px-2 py-2 text-xs font-medium text-navy-900 capitalize hover:border-navy-600 hover:bg-ivory-50"
              >
                {a.role}
              </button>
            ))}
          </div>
        </div>
    </AuthLayout>
  )
}
