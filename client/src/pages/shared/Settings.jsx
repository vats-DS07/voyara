import { useState } from 'react'
import { BadgeCheck, Pencil, Trash2, UserPlus } from 'lucide-react'
import { PageTitle, Panel, Empty } from '../../components/dashboard/kit'
import { TextField, TextAreaField, FormError, FieldShell } from '../../components/ui/form'
import PasswordInput from '../../components/ui/PasswordInput'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import useForm from '../../hooks/useForm'
import useResource from '../../hooks/useResource'
import { useAuth, ROLE_LABEL } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { getMe, updateProfile, changePassword, listSavedTravellers, saveTraveller, deleteSavedTraveller } from '../../services/accountService'
import { CATEGORIES } from '../../data/destinations'

export default function Settings({ embedded = false }) {
  const { user } = useAuth()
  const me = useResource(() => getMe(), [user._id])
  return (
    <>
      {embedded ? (
        <h2 className="mb-5 text-2xl font-semibold">Your administrator account</h2>
      ) : (
        <PageTitle title="Profile & settings" body={`Signed in as ${user.email} · ${ROLE_LABEL[user.role]}`} />
      )}
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">{me.data && <ProfileForm key={me.data._id} me={me.data} />}</div>
        <div className="space-y-6">
          <PasswordForm />
          {user.role === 'traveller' && <SavedTravellers />}
        </div>
      </div>
    </>
  )
}

function ProfileForm({ me }) {
  const { notify } = useToast()
  const form = useForm({
    name: me.name,
    phone: me.phone || '',
    interests: me.interests || [],
    businessName: me.partnerProfile?.businessName || '',
    city: me.partnerProfile?.city || '',
    website: me.partnerProfile?.website || '',
    description: me.partnerProfile?.description || '',
  })
  const [saving, setSaving] = useState(false)
  const v = form.values

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateProfile({
        name: v.name,
        phone: v.phone,
        interests: v.interests,
        partnerProfile: me.role === 'partner' ? { businessName: v.businessName, city: v.city, website: v.website, description: v.description } : undefined,
      })
      notify('Profile saved.', 'success')
    } catch (err) {
      form.applyError(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel title="Profile">
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormError message={form.formError} />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField form={form} name="name" label="Full name" autoComplete="name" />
          <TextField form={form} name="phone" label="Phone" optional autoComplete="tel" placeholder="+91 98765 43210" />
        </div>
        <FieldShell id="email" label="Email" hint="Contact Voyara support to change your sign-in email.">
          <input id="email" className="field-input bg-ivory-50 text-graphite" value={me.email} readOnly />
        </FieldShell>

        {me.role === 'traveller' && (
          <fieldset>
            <legend className="field-label">Travel interests</legend>
            <p className="mb-3 text-sm text-mist">Used to recommend destinations on your overview. Recommendations are rule-based, not AI.</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => {
                const on = v.interests.includes(c.id)
                return (
                  <button
                    type="button"
                    key={c.id}
                    aria-pressed={on}
                    onClick={() => form.setValue('interests', on ? v.interests.filter((x) => x !== c.id) : [...v.interests, c.id])}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${on ? 'border-navy-900 bg-navy-900 text-ivory-50' : 'border-ivory-300 text-graphite hover:border-navy-600'}`}
                  >
                    {c.label}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}

        {me.role === 'partner' && (
          <div className="space-y-5 border-t border-ivory-200 pt-5">
            <p className="flex items-center gap-2 text-sm">
              <BadgeCheck className={`size-4 ${me.partnerProfile?.verified ? 'text-teal-500' : 'text-mist'}`} aria-hidden />
              {me.partnerProfile?.verified ? 'Verified partner' : 'Not verified yet — Voyara reviews new partners before verification.'}
            </p>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField form={form} name="businessName" label="Business name" />
              <TextField form={form} name="city" label="City" optional />
            </div>
            <TextField form={form} name="website" label="Website" optional placeholder="https://" />
            <TextAreaField form={form} name="description" label="About your business" optional rows={3} />
          </div>
        )}
        <Button type="submit" loading={saving}>
          Save profile
        </Button>
      </form>
    </Panel>
  )
}

function PasswordForm() {
  const { notify } = useToast()
  const form = useForm({ currentPassword: '', newPassword: '', confirm: '' })
  const [saving, setSaving] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const errors = {}
    if (!form.values.currentPassword) errors.currentPassword = 'Enter your current password.'
    if (form.values.newPassword !== form.values.confirm) errors.confirm = 'Passwords do not match.'
    if (Object.keys(errors).length) return form.applyError({ errors })
    setSaving(true)
    try {
      await changePassword(form.values)
      form.reset()
      notify('Password changed. Any other signed-in devices have been signed out.', 'success')
    } catch (err) {
      form.applyError(err)
    } finally {
      setSaving(false)
    }
  }
  const field = (name, label, auto) => (
    <FieldShell id={`f-${name}`} label={label} error={form.errors[name]}>
      <PasswordInput {...form.bind(name)} autoComplete={auto} />
    </FieldShell>
  )
  return (
    <Panel title="Change password">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={form.formError} />
        {field('currentPassword', 'Current password', 'current-password')}
        {field('newPassword', 'New password', 'new-password')}
        {field('confirm', 'Confirm new password', 'new-password')}
        <p className="text-xs text-mist">At least 8 characters, with a letter and a number.</p>
        <Button type="submit" variant="outline" loading={saving}>
          Change password
        </Button>
      </form>
    </Panel>
  )
}

function SavedTravellers() {
  const res = useResource(() => listSavedTravellers(), [])
  const { notify } = useToast()
  const confirm = useConfirm()
  const [editing, setEditing] = useState(null) // null | {} | traveller
  const form = useForm({ fullName: '', age: '' })
  const [saving, setSaving] = useState(false)

  const open = (t) => {
    form.reset(t ? { fullName: t.fullName, age: String(t.age) } : { fullName: '', age: '' })
    setEditing(t || {})
  }
  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await saveTraveller(form.values, editing._id)
      notify(editing._id ? 'Traveller updated.' : 'Traveller saved.', 'success')
      setEditing(null)
      res.reload()
    } catch (err) {
      form.applyError(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel
      title="Saved travellers"
      action={
        <Button size="sm" variant="ghost" onClick={() => open(null)}>
          <UserPlus className="size-4" /> Add
        </Button>
      }
    >
      <p className="mb-4 text-sm text-graphite">People you often travel with. Pick them at checkout instead of retyping details.</p>
      {res.data?.length ? (
        <ul className="divide-y divide-ivory-200">
          {res.data.map((t) => (
            <li key={t._id} className="flex items-center justify-between gap-3 py-2.5">
              <span>
                <span className="font-medium">{t.fullName}</span> <span className="text-sm text-mist">· age {t.age}</span>
              </span>
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => open(t)} aria-label={`Edit ${t.fullName}`}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove ${t.fullName}`}
                  onClick={async () => {
                    if (await confirm({ title: `Remove ${t.fullName}?`, body: 'Existing bookings keep their traveller details.', confirmLabel: 'Remove', tone: 'danger' })) {
                      await deleteSavedTraveller(t._id)
                      res.reload()
                      notify('Traveller removed.', 'info')
                    }
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        !res.loading && <Empty title="No saved travellers" body="Add the people you book trips with." />
      )}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?._id ? 'Edit traveller' : 'Add a traveller'}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="traveller-form" loading={saving}>
              Save traveller
            </Button>
          </>
        }
      >
        <form id="traveller-form" onSubmit={submit} noValidate className="space-y-4">
          <FormError message={form.formError} />
          <TextField form={form} name="fullName" label="Full name (as on ID)" />
          <TextField form={form} name="age" label="Age" type="number" min="0" max="120" inputMode="numeric" />
        </form>
      </Modal>
    </Panel>
  )
}
