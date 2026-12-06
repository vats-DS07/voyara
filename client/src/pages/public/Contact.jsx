import { useState } from 'react'
import { Mail, MapPin, Clock, CheckCircle2 } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import { Field, DemoNote } from '../../components/ui'
import { useToast } from '../../context/ToastContext'
import { submitContactMessage } from '../../services/catalogService'
import { USE_MOCK } from '../../services/api'

const TOPICS = ['Planning a trip', 'A booking I made', 'Becoming a travel partner', 'Something else']
const EMPTY = { name: '', email: '', topic: TOPICS[0], message: '' }

const validate = (v) => {
  const e = {}
  if (v.name.trim().length < 2) e.name = 'Enter your name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = 'Enter a valid email address.'
  if (v.message.trim().length < 20) e.message = 'Tell us a little more — at least 20 characters.'
  return e
}

export default function Contact() {
  const { notify } = useToast()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const set = (k) => (e) => {
    setValues((v) => ({ ...v, [k]: e.target.value }))
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length) return
    setSending(true)
    try {
      await submitContactMessage(values)
      setSent(true)
      setValues(EMPTY)
      notify('Message sent. We reply within two working days.', 'success')
    } catch (err) {
      notify(err.message || 'Your message could not be sent. Try again.', 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'Contact' }]} title="Talk to us" body="Questions about a trip, a booking or partnering with Voyara. We read every message." />

      <section className="container-page grid gap-12 py-14 md:py-20 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
        <div className="space-y-8">
          {[
            { icon: Mail, title: 'Email', body: 'hello@voyara.demo' },
            { icon: MapPin, title: 'Studio', body: 'Indiranagar, Bengaluru, India' },
            { icon: Clock, title: 'Hours', body: 'Monday to Friday, 10:00–18:00 IST' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-navy-900 text-gold-300">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold">{title}</h2>
                <p className="text-graphite">{body}</p>
              </div>
            </div>
          ))}
          <DemoNote>Contact details are placeholders for this academic project. {USE_MOCK ? 'In preview mode, messages are stored in this browser only and are not delivered.' : 'Messages are stored in the Voyara database for the team to read.'}</DemoNote>
        </div>

        <div className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-6 shadow-soft sm:p-9">
          {sent ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto size-10 text-teal-500" aria-hidden />
              <h2 className="mt-4 text-2xl font-semibold">Message sent</h2>
              <p className="text-body mx-auto mt-2 max-w-sm">Thanks for writing. We reply within two working days.</p>
              <Button variant="outline" className="mt-6" onClick={() => setSent(false)}>
                Send another message
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-2">
              <Field id="c-name" label="Your name" error={errors.name}>
                <input id="c-name" className="field-input" value={values.name} onChange={set('name')} autoComplete="name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'c-name-error' : undefined} />
              </Field>
              <Field id="c-email" label="Email" error={errors.email}>
                <input id="c-email" type="email" className="field-input" value={values.email} onChange={set('email')} autoComplete="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'c-email-error' : undefined} />
              </Field>
              <div className="sm:col-span-2">
                <Field id="c-topic" label="What is it about?">
                  <select id="c-topic" className="field-input" value={values.topic} onChange={set('topic')}>
                    {TOPICS.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field id="c-message" label="Message" error={errors.message} hint={`${values.message.trim().length} / 20 characters minimum`}>
                  <textarea id="c-message" rows={6} className="field-input resize-y" value={values.message} onChange={set('message')} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'c-message-error' : undefined} />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" size="lg" loading={sending}>
                  {sending ? 'Sending…' : 'Send message'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </section>
    </>
  )
}
