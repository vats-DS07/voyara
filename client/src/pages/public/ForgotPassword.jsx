import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import AuthLayout from '../../components/layout/AuthLayout'
import Button from '../../components/ui/Button'
import { Field } from '../../components/ui'
import { requestPasswordReset } from '../../services/authService'
import { USE_MOCK } from '../../services/api'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sentTo, setSentTo] = useState('')
  const [previewLink, setPreviewLink] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Enter the email you registered with.')
      return
    }
    setLoading(true)
    try {
      const res = await requestPasswordReset(email.trim())
      setPreviewLink(res.previewLink || '')
      setSentTo(email.trim())
    } catch (err) {
      setError(err.message || 'Could not send the reset link. Try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title={sentTo ? 'Check your inbox' : 'Reset your password'}
      body={sentTo ? null : 'Enter your account email and we will send you a link to choose a new password.'}
      image="1476610182048-b716b8518aae"
      caption="Seljalandsfoss, South Iceland"
    >
      {sentTo ? (
        <div>
          <div className="flex gap-4 rounded-[var(--radius-card)] border border-teal-100 bg-teal-50 p-5">
            <MailCheck className="size-6 shrink-0 text-teal-600" aria-hidden />
            <p className="text-[15px] leading-6 text-teal-700">
              If an account exists for <span className="font-semibold">{sentTo}</span>, a reset link is on its way. The link expires in 30 minutes.
            </p>
          </div>
          {previewLink ? (
            <div className="mt-4 rounded-[var(--radius-control)] border border-dashed border-gold-300 bg-gold-100/50 p-4 text-sm">
              <p className="font-semibold text-gold-700">Preview mode: no email is sent</p>
              <p className="mt-1 text-graphite">Until the backend can send email, open the reset link directly:</p>
              <Link to={previewLink} className="mt-2 inline-block font-semibold text-navy-900 underline underline-offset-4">
                Open the reset link
              </Link>
            </div>
          ) : (
            <p className="mt-4 text-xs leading-5 text-mist">
              {USE_MOCK
                ? 'Preview mode: no email is sent until the backend is connected.'
                : 'This academic project has no email service. In development, the reset link is printed in the API server terminal.'}
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Button to="/login">Back to sign in</Button>
            <Button variant="outline" onClick={() => setSentTo('')}>
              Use a different email
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5">
          <Field id="fp-email" label="Email" error={error}>
            <input
              id="fp-email"
              type="email"
              autoComplete="email"
              className="field-input"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setError('')
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'fp-email-error' : undefined}
            />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={loading}>
            {loading ? 'Sending link…' : 'Send reset link'}
          </Button>
          <p className="text-center text-sm text-graphite">
            Remembered it?{' '}
            <Link to="/login" className="font-semibold text-navy-900 hover:text-gold-700">
              Sign in
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  )
}
