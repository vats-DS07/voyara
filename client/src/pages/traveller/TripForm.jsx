import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Minus, Plus } from 'lucide-react'
import { PageTitle, Panel, LoadingState, ErrorState } from '../../components/dashboard/kit'
import { TextField, TextAreaField, SelectField, FormError } from '../../components/ui/form'
import Button from '../../components/ui/Button'
import useForm from '../../hooks/useForm'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { createTrip, getTrip, updateTrip } from '../../services/tripService'
import { listDestinations } from '../../services/catalogService'
import { photo, formatPrice, dateOnly } from '../../lib/format'

const today = () => new Date().toISOString().slice(0, 10)

/** Create a trip (/traveller/trips/new) or edit one (/traveller/trips/:id/edit). */
export default function TripForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  const trip = useResource(() => getTrip(id), [id], { enabled: editing })
  if (editing && trip.loading) return <LoadingState />
  if (editing && trip.error) return <ErrorState error={trip.error} onRetry={trip.reload} />
  return <TripFormInner key={id || 'new'} trip={editing ? trip.data : null} />
}

function TripFormInner({ trip }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { notify } = useToast()
  const destinations = useResource(() => listDestinations({ limit: 100, sort: 'name' }), [])
  const form = useForm(
    trip
      ? { title: trip.title, destination: trip.destination, startDate: dateOnly(trip.startDate), endDate: dateOnly(trip.endDate), travellers: trip.travellers, budget: trip.budget || '', notes: trip.notes || '', status: trip.status }
      : { title: '', destination: params.get('destination') || '', startDate: '', endDate: '', travellers: Number(params.get('travellers')) || 2, budget: '', notes: '' },
  )
  const [saving, setSaving] = useState(false)
  const v = form.values
  const selected = destinations.data?.items.find((d) => d.slug === v.destination)

  // Suggest a title from the destination when the user has not typed one.
  useEffect(() => {
    if (!trip && selected && !form.values.title) form.setValue('title', `Trip to ${selected.name}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.slug])

  const days = v.startDate && v.endDate && v.endDate >= v.startDate ? Math.round((new Date(v.endDate) - new Date(v.startDate)) / 86400000) + 1 : null

  const submit = async (e) => {
    e.preventDefault()
    if (!trip && v.startDate && v.startDate < today()) return form.applyError({ errors: { startDate: 'Choose today or a later date for a new trip.' } })
    setSaving(true)
    try {
      const saved = trip ? await updateTrip(trip._id, v) : await createTrip(v)
      notify(trip ? 'Trip updated.' : 'Trip created. Now plan your days.', 'success')
      navigate(`/traveller/trips/${saved._id}`)
    } catch (err) {
      form.applyError(err)
      if (!err.errors) notify(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageTitle
        title={trip ? 'Edit trip' : 'Plan a new trip'}
        body={trip ? 'Change the destination, dates or group size.' : 'Pick a destination, dates and who is going. You will plan each day next.'}
        back={{ to: trip ? `/traveller/trips/${trip._id}` : '/traveller/trips', label: trip ? 'Back to trip' : 'My trips' }}
      />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <form onSubmit={submit} noValidate className="space-y-5">
            <FormError message={form.formError} />
            <SelectField form={form} name="destination" label="Destination" disabled={destinations.loading}>
              <option value="">{destinations.loading ? 'Loading destinations…' : 'Choose a destination'}</option>
              {destinations.data?.items.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}, {d.country}
                </option>
              ))}
            </SelectField>
            <TextField form={form} name="title" label="Trip name" placeholder="Kyoto in maple season" maxLength={100} />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField form={form} name="startDate" label="Start date" type="date" min={trip ? undefined : today()} />
              <TextField form={form} name="endDate" label="End date" type="date" min={v.startDate || today()} hint={days ? `${days} ${days === 1 ? 'day' : 'days'}` : undefined} />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <span id="f-travellers-label" className="field-label">
                  Travellers
                </span>
                <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-ivory-300 bg-white px-2 py-1.5" role="group" aria-labelledby="f-travellers-label">
                  <button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-ivory-100 disabled:opacity-40" disabled={v.travellers <= 1} onClick={() => form.setValue('travellers', Number(v.travellers) - 1)} aria-label="Fewer travellers">
                    <Minus className="size-4" />
                  </button>
                  <span className="font-display text-lg font-semibold tabular-nums" aria-live="polite">
                    {v.travellers}
                  </span>
                  <button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-ivory-100 disabled:opacity-40" disabled={v.travellers >= 20} onClick={() => form.setValue('travellers', Number(v.travellers) + 1)} aria-label="More travellers">
                    <Plus className="size-4" />
                  </button>
                </div>
                {form.errors.travellers && <p className="mt-1.5 text-sm text-danger-500">{form.errors.travellers}</p>}
              </div>
              <TextField form={form} name="budget" label="Budget (₹)" optional type="number" min="0" step="500" inputMode="numeric" placeholder="e.g. 200000" />
            </div>
            {trip && (
              <SelectField form={form} name="status" label="Trip status" hint="Booked trips are marked automatically when linked to a booking; you can also set it yourself.">
                <option value="planning">Planning</option>
                <option value="booked">Booked</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </SelectField>
            )}
            <TextAreaField form={form} name="notes" label="Notes" optional rows={3} placeholder="Things to remember, visa reminders, packing ideas…" maxLength={2000} />
            <div className="flex flex-wrap gap-3 pt-2">
              <Button type="submit" loading={saving}>
                {trip ? 'Save changes' : 'Create trip'}
              </Button>
              <Button type="button" variant="outline" onClick={() => navigate(-1)}>
                Cancel
              </Button>
            </div>
          </form>
        </Panel>

        <aside aria-label="Destination preview">
          {selected ? (
            <div className="overflow-hidden rounded-[var(--radius-card)] border border-ivory-200 bg-white">
              <img src={photo(selected.images[0], 800)} alt="" className="aspect-[4/3] img-cover" />
              <div className="p-5">
                <p className="text-sm text-mist">{selected.country}</p>
                <p className="font-display text-xl font-semibold">{selected.name}</p>
                <p className="text-body mt-1">{selected.tagline}</p>
                <dl className="mt-4 space-y-1 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-graphite">Best season</dt>
                    <dd className="text-right font-medium">{selected.bestSeason}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-graphite">Ideal length</dt>
                    <dd className="font-medium">{selected.idealDuration}</dd>
                  </div>
                  {selected.startingPrice && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-graphite">Packages from</dt>
                      <dd className="font-medium">{formatPrice(selected.startingPrice)}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>
          ) : (
            <div className="rounded-[var(--radius-card)] border border-dashed border-ivory-300 p-8 text-center text-sm text-mist">Choose a destination to see its best season and ideal trip length.</div>
          )}
        </aside>
      </div>
    </>
  )
}
