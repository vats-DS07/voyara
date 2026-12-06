import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageTitle, Panel, LoadingState, ErrorState } from '../../components/dashboard/kit'
import { TextField, TextAreaField, SelectField, FormError, ListEditor, PhotoPicker, FieldShell } from '../../components/ui/form'
import Button from '../../components/ui/Button'
import useForm from '../../hooks/useForm'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { adminGetDestination, createDestination, updateDestination, CONTINENT_OPTIONS } from '../../services/adminService'
import { CATEGORIES, MONTHS } from '../../data/destinations'

export default function DestinationForm() {
  const { id } = useParams()
  const res = useResource(() => adminGetDestination(id), [id], { enabled: Boolean(id) })
  if (id && res.loading) return <LoadingState />
  if (id && res.error) return <ErrorState error={res.error} onRetry={res.reload} />
  return <Inner key={id || 'new'} d={id ? res.data : null} />
}

function Inner({ d }) {
  const navigate = useNavigate()
  const { notify } = useToast()
  const form = useForm(
    d
      ? { ...d, lat: String(d.coordinates.lat), lng: String(d.coordinates.lng), startingPrice: d.startingPrice ?? '', highlights: d.highlights || [] }
      : {
          name: '', country: '', continent: '', categories: [], tagline: '', description: '', highlights: [], bestSeason: '', bestMonths: [], idealDuration: '', startingPrice: '', images: [], lat: '', lng: '',
          language: '', currency: '', featured: false, isActive: true,
        },
  )
  const [saving, setSaving] = useState(false)
  const v = form.values
  const toggleIn = (key, val) => form.setValue(key, v[key].includes(val) ? v[key].filter((x) => x !== val) : [...v[key], val])

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    const payload = { ...v, coordinates: { lat: v.lat, lng: v.lng } }
    try {
      if (d) await updateDestination(d._id, payload)
      else await createDestination(payload)
      notify(d ? `${v.name} updated.` : `${v.name} added to the catalogue.`, 'success')
      navigate('/admin/destinations')
    } catch (err) {
      form.applyError(err)
    } finally {
      setSaving(false)
    }
  }

  const chip = (on) => `rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${on ? 'border-navy-900 bg-navy-900 text-ivory-50' : 'border-ivory-300 text-graphite hover:border-navy-600'}`

  return (
    <>
      <PageTitle back={{ to: '/admin/destinations', label: 'Destinations' }} title={d ? `Edit ${d.name}` : 'Add a destination'} />
      <form onSubmit={submit} noValidate className="space-y-6">
        <FormError message={form.formError} />
        <Panel title="Basics">
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField form={form} name="name" label="Name" maxLength={80} />
            <TextField form={form} name="country" label="Country" />
            <SelectField form={form} name="continent" label="Region">
              <option value="">Choose a region</option>
              {CONTINENT_OPTIONS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </SelectField>
            <TextField form={form} name="tagline" label="Tagline" className="sm:col-span-3" maxLength={120} />
            <TextAreaField form={form} name="description" label="Description" rows={5} className="sm:col-span-3" maxLength={2000} hint={`${v.description.trim().length} / 2000 (at least 50)`} />
          </div>
          <fieldset className="mt-5">
            <legend className="field-label">Categories</legend>
            <div className="flex flex-wrap gap-2" aria-invalid={form.errors.categories ? true : undefined} id="f-categories">
              {CATEGORIES.map((c) => (
                <button key={c.id} type="button" aria-pressed={v.categories.includes(c.id)} onClick={() => toggleIn('categories', c.id)} className={chip(v.categories.includes(c.id))}>
                  {c.label}
                </button>
              ))}
            </div>
            {form.errors.categories && <p className="mt-1.5 text-sm text-danger-500">{form.errors.categories}</p>}
          </fieldset>
        </Panel>

        <Panel title="When to go">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField form={form} name="bestSeason" label="Best season (as travellers will read it)" placeholder="April to October" />
            <TextField form={form} name="idealDuration" label="Ideal length" optional placeholder="4–5 days" />
          </div>
          <fieldset className="mt-5">
            <legend className="field-label">Good months (used by the “When” search)</legend>
            <div className="flex flex-wrap gap-2" id="f-bestMonths" aria-invalid={form.errors.bestMonths ? true : undefined}>
              {MONTHS.map((m, i) => (
                <button key={m} type="button" aria-pressed={v.bestMonths.includes(i + 1)} onClick={() => toggleIn('bestMonths', i + 1)} className={chip(v.bestMonths.includes(i + 1))}>
                  {m.slice(0, 3)}
                </button>
              ))}
            </div>
            {form.errors.bestMonths && <p className="mt-1.5 text-sm text-danger-500">{form.errors.bestMonths}</p>}
          </fieldset>
        </Panel>

        <Panel title="Details">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <TextField form={form} name="language" label="Language" optional />
            <TextField form={form} name="currency" label="Currency" optional />
            <TextField form={form} name="startingPrice" label="Indicative price (₹)" optional type="number" min="0" hint="Packages override this with their lowest price." />
            <FieldShell id="coords" label="Map position">
              <div className="grid grid-cols-2 gap-2">
                <input {...form.bind('lat')} className="field-input" type="number" step="any" placeholder="Lat" aria-label="Latitude" />
                <input {...form.bind('lng')} className="field-input" type="number" step="any" placeholder="Lng" aria-label="Longitude" />
              </div>
              {(form.errors.lat || form.errors.lng) && <p className="mt-1.5 text-sm text-danger-500">{form.errors.lat || form.errors.lng}</p>}
            </FieldShell>
          </div>
          <div className="mt-5">
            <ListEditor id="highlights" label="Highlights" items={v.highlights} onChange={(x) => form.setValue('highlights', x)} placeholder="Sunset from Oia castle" max={10} />
          </div>
          <div className="mt-5 flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-navy-900" {...form.bind('featured', { type: 'checkbox' })} /> Feature on the home page
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-navy-900" {...form.bind('isActive', { type: 'checkbox' })} /> Visible on the public site
            </label>
          </div>
        </Panel>

        <Panel title="Photos">
          <PhotoPicker id="images" label="Destination photos" value={v.images} onChange={(x) => form.setValue('images', x)} error={form.errors.images} />
        </Panel>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" size="lg" loading={saving}>
            {d ? 'Save changes' : 'Add destination'}
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={() => navigate('/admin/destinations')}>
            Cancel
          </Button>
        </div>
      </form>
    </>
  )
}
