import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Info } from 'lucide-react'
import { PageTitle, Panel, LoadingState, ErrorState, StatusBadge } from '../../components/dashboard/kit'
import { TextField, TextAreaField, SelectField, FormError, ListEditor, PhotoPicker, FieldShell } from '../../components/ui/form'
import Button from '../../components/ui/Button'
import useForm from '../../hooks/useForm'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { getMyPackage, createPackage, updatePackage, policyText } from '../../services/partnerService'
import { listDestinations } from '../../services/catalogService'
import { CATEGORIES } from '../../data/destinations'

export default function PackageForm() {
  const { id } = useParams()
  const res = useResource(() => getMyPackage(id), [id], { enabled: Boolean(id) })
  if (id && res.loading) return <LoadingState />
  if (id && res.error) return <ErrorState error={res.error} onRetry={res.reload} />
  return <PackageFormInner key={id || 'new'} pkg={id ? res.data : null} />
}

const emptyDays = (n, existing = []) => Array.from({ length: n }, (_, i) => existing[i] || { title: '', description: '' })

function PackageFormInner({ pkg }) {
  const navigate = useNavigate()
  const { notify } = useToast()
  const destinations = useResource(() => listDestinations({ limit: 100, sort: 'name' }), [])
  const form = useForm(
    pkg
      ? {
          title: pkg.title,
          destinationSlug: pkg.destinationSlug,
          category: pkg.category,
          summary: pkg.summary,
          durationDays: String(pkg.durationDays),
          pricePerPerson: String(pkg.pricePerPerson),
          maxGroupSize: String(pkg.maxGroupSize),
          inclusions: pkg.inclusions,
          exclusions: pkg.exclusions || [],
          itinerary: pkg.itinerary.map((d) => ({ title: d.title, description: d.description })),
          images: pkg.images,
          fullDays: String(pkg.cancellationTiers?.[0]?.daysBefore ?? 30),
          partialDays: String(pkg.cancellationTiers?.[1]?.daysBefore ?? 14),
          partialPercent: String(pkg.cancellationTiers?.[1]?.refundPercent ?? 50),
        }
      : {
          title: '',
          destinationSlug: '',
          category: '',
          summary: '',
          durationDays: '4',
          pricePerPerson: '',
          maxGroupSize: '12',
          inclusions: [],
          exclusions: [],
          itinerary: emptyDays(4),
          images: [],
          fullDays: '30',
          partialDays: '14',
          partialPercent: '50',
        },
  )
  const [saving, setSaving] = useState(false)
  const v = form.values
  const days = Number(v.durationDays)
  const tiers = [
    { daysBefore: v.fullDays, refundPercent: 100 },
    { daysBefore: v.partialDays, refundPercent: v.partialPercent },
  ]

  const setDays = (value) => {
    form.setValue('durationDays', value)
    const n = Number(value)
    if (Number.isInteger(n) && n >= 1 && n <= 30) form.setValue('itinerary', emptyDays(n, v.itinerary))
  }
  const setDay = (i, patch) => {
    form.setValue(
      'itinerary',
      v.itinerary.map((d, x) => (x === i ? { ...d, ...patch } : d)),
    )
    form.setErrors((e) => ({ ...e, [`itinerary_${i}_title`]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    const payload = { ...v, cancellationTiers: tiers }
    try {
      const saved = pkg ? await updatePackage(pkg._id, payload) : await createPackage(payload)
      if (!pkg) notify('Draft saved. Add departure dates, then submit it for review.', 'success')
      else notify(saved.sentForReview ? 'Saved. Price or length changed, so the package went back to Voyara for review.' : 'Package saved.', saved.sentForReview ? 'info' : 'success')
      navigate(pkg ? '/partner/packages' : `/partner/availability?package=${saved._id}`)
    } catch (err) {
      form.applyError(err)
      if (err.errors) notify('Some fields need attention.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const tierValid = Number(v.fullDays) > Number(v.partialDays) && Number(v.partialPercent) >= 0 && Number(v.partialPercent) < 100

  return (
    <>
      <PageTitle back={{ to: '/partner/packages', label: 'Packages' }} title={pkg ? `Edit “${pkg.title}”` : 'Create a package'} body={pkg ? null : 'New packages are saved as drafts. Add departure dates, then submit for Voyara review.'} actions={pkg && <StatusBadge status={pkg.status} />} />
      {pkg?.status === 'published' && (
        <p className="mb-6 flex gap-2 rounded-[var(--radius-control)] bg-gold-100 p-4 text-sm text-gold-700">
          <Info className="size-4 shrink-0" aria-hidden /> This package is live. Changing the price or the number of days sends it back for review and hides it until approved.
        </p>
      )}
      <form onSubmit={submit} noValidate className="space-y-6">
        <FormError message={form.formError} />
        <Panel title="Basics">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField form={form} name="title" label="Package title" className="sm:col-span-2" maxLength={100} />
            <SelectField form={form} name="destinationSlug" label="Destination">
              <option value="">Choose a destination</option>
              {destinations.data?.items.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}, {d.country}
                </option>
              ))}
            </SelectField>
            <SelectField form={form} name="category" label="Trip type">
              <option value="">Choose a type</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </SelectField>
            <TextAreaField form={form} name="summary" label="Summary" rows={3} className="sm:col-span-2" maxLength={300} hint={`${v.summary.trim().length} / 300 characters (at least 20)`} />
          </div>
        </Panel>

        <Panel title="Price and size">
          <div className="grid gap-5 sm:grid-cols-3">
            <FieldShell id="f-durationDays" label="Length (days)" error={form.errors.durationDays} hint={days >= 1 ? `${days - 1} nights` : undefined}>
              <input id="f-durationDays" className="field-input" type="number" min="1" max="30" value={v.durationDays} onChange={(e) => setDays(e.target.value)} aria-invalid={form.errors.durationDays ? true : undefined} />
            </FieldShell>
            <TextField form={form} name="pricePerPerson" label="Price per person (₹)" type="number" min="1000" step="500" inputMode="numeric" />
            <TextField form={form} name="maxGroupSize" label="Maximum group size" type="number" min="1" max="50" inputMode="numeric" />
          </div>
        </Panel>

        <Panel title="What's included">
          <div className="grid gap-6 lg:grid-cols-2">
            <ListEditor id="inclusions" label="Included" items={v.inclusions} onChange={(x) => form.setValue('inclusions', x)} placeholder="e.g. 4 nights in a cave suite" error={form.errors.inclusions} />
            <ListEditor id="exclusions" label="Not included" items={v.exclusions} onChange={(x) => form.setValue('exclusions', x)} placeholder="e.g. International flights" />
          </div>
        </Panel>

        <Panel title="Day-by-day plan">
          {form.errors.itinerary && <p className="mb-3 text-sm text-danger-500">{form.errors.itinerary}</p>}
          <ol className="space-y-4">
            {v.itinerary.map((d, i) => (
              <li key={i} className="grid gap-3 rounded-[var(--radius-control)] border border-ivory-200 p-4 sm:grid-cols-[80px_1fr]">
                <span className="font-display font-semibold text-navy-900">Day {i + 1}</span>
                <div className="space-y-3">
                  <FieldShell id={`itinerary_${i}_title`} label={`Day ${i + 1} title`} error={form.errors[`itinerary_${i}_title`]}>
                    <input id={`itinerary_${i}_title`} className="field-input" value={d.title} onChange={(e) => setDay(i, { title: e.target.value })} placeholder="Arrive in Oia" maxLength={80} aria-invalid={form.errors[`itinerary_${i}_title`] ? true : undefined} />
                  </FieldShell>
                  <label htmlFor={`itinerary_${i}_desc`} className="sr-only">
                    Day {i + 1} description
                  </label>
                  <textarea id={`itinerary_${i}_desc`} className="field-input" rows={2} value={d.description} onChange={(e) => setDay(i, { description: e.target.value })} placeholder="What happens on this day" maxLength={400} />
                </div>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Photos">
          <PhotoPicker id="images" label="Package photos" value={v.images} onChange={(x) => form.setValue('images', x)} error={form.errors.images} />
        </Panel>

        <Panel title="Cancellation policy">
          <div className="grid gap-5 sm:grid-cols-3">
            <FieldShell id="fullDays" label="Full refund if cancelled at least (days before)">
              <input id="fullDays" className="field-input" type="number" min="1" value={v.fullDays} onChange={(e) => form.setValue('fullDays', e.target.value)} />
            </FieldShell>
            <FieldShell id="partialDays" label="Partial refund down to (days before)">
              <input id="partialDays" className="field-input" type="number" min="0" value={v.partialDays} onChange={(e) => form.setValue('partialDays', e.target.value)} />
            </FieldShell>
            <FieldShell id="partialPercent" label="Partial refund (%)">
              <input id="partialPercent" className="field-input" type="number" min="0" max="99" value={v.partialPercent} onChange={(e) => form.setValue('partialPercent', e.target.value)} />
            </FieldShell>
          </div>
          {form.errors.cancellationTiers || !tierValid ? (
            <p className="mt-3 text-sm text-danger-500">{form.errors.cancellationTiers || 'Full-refund days must be greater than partial-refund days, and the partial refund 0–99%.'}</p>
          ) : (
            <p className="mt-3 rounded-lg bg-teal-50 p-3 text-sm text-teal-700">Travellers will see: “{policyText(tiers)}”</p>
          )}
        </Panel>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" size="lg" loading={saving}>
            {pkg ? 'Save changes' : 'Save draft and add dates'}
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={() => navigate('/partner/packages')}>
            Cancel
          </Button>
        </div>
      </form>
    </>
  )
}
