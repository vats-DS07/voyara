import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AuthLayout from '../../components/layout/AuthLayout'
import Button from '../../components/ui/Button'
import PasswordInput from '../../components/ui/PasswordInput'
import { FieldShell, FormError } from '../../components/ui/form'
import { useToast } from '../../context/ToastContext'
import { resetPassword } from '../../services/authService'

export default function ResetPassword() {
  const { token } = useParams()
  const navigate = useNavigate()
  const { notify } = useToast()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    if (!(password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password))) found.password = 'Use at least 8 characters with a letter and a number.'
    if (confirm !== password) found.confirm = 'Passwords do not match.'
    setErrors(found)
    setFormError('')
    if (Object.keys(found).length) return
    setLoading(true)
    try {
      await resetPassword(token, password)
      notify('Password updated. Sign in with your new password.', 'success')
      navigate('/login', { replace: true })
    } catch (err) {
      setErrors(err.errors || {})
      setFormError(err.errors ? '' : err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Choose a new password" body="Reset links work once and expire after 30 minutes." image="1476610182048-b716b8518aae" caption="Seljalandsfoss, South Iceland">
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormError message={formError} />
        {formError && (
          <Link to="/forgot-password" className="text-sm font-semibold text-navy-900 underline">
            Request a new link
          </Link>
        )}
        <FieldShell id="rp-password" label="New password" error={errors.password}>
          <PasswordInput id="rp-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={errors.password ? true : undefined} aria-describedby={errors.password ? 'rp-password-error' : undefined} />
        </FieldShell>
        <FieldShell id="rp-confirm" label="Confirm new password" error={errors.confirm}>
          <PasswordInput id="rp-confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={errors.confirm ? true : undefined} aria-describedby={errors.confirm ? 'rp-confirm-error' : undefined} />
        </FieldShell>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Update password
        </Button>
      </form>
    </AuthLayout>
  )
}
