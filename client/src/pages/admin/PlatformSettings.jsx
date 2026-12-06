import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { PageTitle, Panel, LoadingState } from '../../components/dashboard/kit'
import { TextField, FormError } from '../../components/ui/form'
import Button from '../../components/ui/Button'
import Settings from '../shared/Settings'
import useForm from '../../hooks/useForm'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { useAuth } from '../../context/AuthContext'
import { getSettings, updateSettings, resetDemo } from '../../services/adminService'
import { USE_MOCK } from '../../services/api'

export default function PlatformSettings() {
  const res = useResource(() => getSettings(), [])
  return (
    <>
      <PageTitle title="Platform settings" body="Settings for the whole platform. Your own name and password are under My account." />
      {res.loading ? <LoadingState /> : <PlatformForm key={JSON.stringify(res.data)} settings={res.data} />}
      {USE_MOCK && <DemoReset />}
      <div className="mt-10 border-t border-ivory-200 pt-8">
        <Settings embedded />
      </div>
    </>
  )
}

function PlatformForm({ settings }) {
  const form = useForm(settings)
  const { notify } = useToast()
  const [saving, setSaving] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateSettings(form.values)
      notify('Platform settings saved.', 'success')
    } catch (err) {
      form.applyError(err)
    } finally {
      setSaving(false)
    }
  }
  return (
    <Panel title="Platform">
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormError message={form.formError} />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField form={form} name="platformName" label="Platform name" />
          <TextField form={form} name="supportEmail" label="Support email" type="email" />
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-navy-900" {...form.bind('maintenanceMode', { type: 'checkbox' })} />
          <span>
            <span className="font-medium">Pause new bookings</span>
            <span className="block text-mist">Shows a notice on the site and blocks new booking requests. Existing bookings are unaffected.</span>
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-navy-900" {...form.bind('allowPartnerSignups', { type: 'checkbox' })} />
          <span>
            <span className="font-medium">Allow new travel partner sign-ups</span>
            <span className="block text-mist">When off, the registration form only accepts traveller accounts.</span>
          </span>
        </label>
        <Button type="submit" loading={saving}>
          Save settings
        </Button>
      </form>
    </Panel>
  )
}

function DemoReset() {
  const confirm = useConfirm()
  const { notify } = useToast()
  const { logout } = useAuth()
  const [busy, setBusy] = useState(false)
  return (
    <Panel title="Preview mode data" className="mt-6">
      <p className="text-sm leading-6 text-graphite">
        Everything you see is demo data stored in this browser. Reset it to the original sample trips, bookings and reviews before a demonstration. You will be signed out.
      </p>
      <Button
        variant="outline"
        className="mt-4"
        loading={busy}
        onClick={async () => {
          if (!(await confirm({ title: 'Reset all demo data?', body: 'Every change made in this browser — new trips, bookings, packages and accounts — is erased and the sample data is restored.', confirmLabel: 'Reset demo data', tone: 'danger' }))) return
          setBusy(true)
          await resetDemo()
          logout()
          notify('Demo data restored. Sign in again to continue.', 'info')
        }}
      >
        <RotateCcw className="size-4" /> Reset demo data
      </Button>
    </Panel>
  )
}
