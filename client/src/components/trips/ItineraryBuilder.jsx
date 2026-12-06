import { useState } from 'react'
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, GripVertical, MapPin, Clock, Utensils, BedDouble, Bus, Landmark, Sparkles, Circle } from 'lucide-react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { TextField, TextAreaField, SelectField, FormError, FieldShell } from '../ui/form'
import useForm from '../../hooks/useForm'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { addItineraryItem, updateItineraryItem, deleteItineraryItem, reorderItinerary } from '../../services/tripService'
import { formatDate, formatPrice, addDays } from '../../lib/format'

export const ITEM_TYPES = {
  activity: { label: 'Activity', icon: Sparkles },
  sightseeing: { label: 'Sightseeing', icon: Landmark },
  food: { label: 'Food & drink', icon: Utensils },
  stay: { label: 'Stay', icon: BedDouble },
  transport: { label: 'Transport', icon: Bus },
  other: { label: 'Other', icon: Circle },
}

const blank = (day) => ({ title: '', day: String(day), type: 'activity', startTime: '', durationMinutes: '', locationName: '', lat: '', lng: '', estimatedCost: '', notes: '' })

export default function ItineraryBuilder({ trip, onChanged, readOnly }) {
  const { notify } = useToast()
  const confirm = useConfirm()
  const [editing, setEditing] = useState(null) // { item?, day }
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(null) // { id, day }
  const form = useForm(blank(1))

  const itemsFor = (day) => trip.items.filter((i) => i.day === day).sort((a, b) => a.order - b.order)

  const open = (day, item) => {
    form.reset(
      item
        ? {
            title: item.title,
            day: String(item.day),
            type: item.type,
            startTime: item.startTime || '',
            durationMinutes: item.durationMinutes ?? '',
            locationName: item.location?.name || '',
            lat: item.location?.lat ?? '',
            lng: item.location?.lng ?? '',
            estimatedCost: item.estimatedCost || '',
            notes: item.notes || '',
          }
        : blank(day),
    )
    setEditing({ item, day })
  }

  const save = async (e) => {
    e.preventDefault()
    const v = form.values
    const payload = { ...v, location: { name: v.locationName, lat: v.lat, lng: v.lng } }
    setBusy(true)
    try {
      if (editing.item) await updateItineraryItem(trip._id, editing.item._id, payload)
      else await addItineraryItem(trip._id, payload)
      notify(editing.item ? 'Itinerary item updated.' : `Added to day ${v.day}.`, 'success')
      setEditing(null)
      onChanged()
    } catch (err) {
      form.applyError({ ...err, errors: err.errors && { ...err.errors, locationName: undefined } })
    } finally {
      setBusy(false)
    }
  }

  const remove = async (item) => {
    if (!(await confirm({ title: `Delete “${item.title}”?`, body: 'This removes it from your itinerary. This cannot be undone.', confirmLabel: 'Delete item', tone: 'danger' }))) return
    try {
      await deleteItineraryItem(trip._id, item._id)
      notify('Item deleted.', 'info')
      onChanged()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const reorder = async (day, ids) => {
    try {
      await reorderItinerary(trip._id, day, ids)
      onChanged()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const move = (day, index, delta) => {
    const ids = itemsFor(day).map((i) => i._id)
    const target = index + delta
    if (target < 0 || target >= ids.length) return
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    reorder(day, ids)
  }

  const dropOn = (day, targetId) => {
    if (!drag || drag.day !== day || drag.id === targetId) return setDrag(null)
    const ids = itemsFor(day).map((i) => i._id).filter((id) => id !== drag.id)
    ids.splice(ids.indexOf(targetId), 0, drag.id)
    setDrag(null)
    reorder(day, ids)
  }

  return (
    <div className="space-y-5">
      {Array.from({ length: trip.days }, (_, i) => i + 1).map((day) => {
        const items = itemsFor(day)
        const dayCost = items.reduce((s, i) => s + (i.estimatedCost || 0), 0)
        return (
          <section key={day} aria-labelledby={`day-${day}`} className="rounded-[var(--radius-card)] border border-ivory-200 bg-white">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-200 px-5 py-3.5">
              <div className="flex items-baseline gap-3">
                <h3 id={`day-${day}`} className="font-display text-lg font-semibold">
                  Day {day}
                </h3>
                <span className="text-sm text-mist">{formatDate(addDays(trip.startDate, day - 1), { weekday: 'short' })}</span>
              </div>
              <div className="flex items-center gap-3">
                {dayCost > 0 && <span className="text-sm text-graphite">Planned {formatPrice(dayCost)}</span>}
                {!readOnly && (
                  <Button size="sm" variant="outline" onClick={() => open(day)} aria-label={`Add an item to day ${day}`}>
                    <Plus className="size-4" /> Add
                  </Button>
                )}
              </div>
            </header>
            {items.length ? (
              <ol className="divide-y divide-ivory-200">
                {items.map((item, index) => {
                  const T = ITEM_TYPES[item.type] || ITEM_TYPES.other
                  return (
                    <li
                      key={item._id}
                      draggable={!readOnly}
                      onDragStart={() => setDrag({ id: item._id, day })}
                      onDragOver={(e) => drag?.day === day && e.preventDefault()}
                      onDrop={() => dropOn(day, item._id)}
                      onDragEnd={() => setDrag(null)}
                      className={`flex gap-3 px-3 py-3.5 sm:px-5 ${drag?.id === item._id ? 'opacity-50' : ''}`}
                    >
                      {!readOnly && <GripVertical className="mt-1 hidden size-4 shrink-0 cursor-grab text-ivory-300 sm:block" aria-hidden />}
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ivory-100 text-navy-800" title={T.label}>
                        <T.icon className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-navy-900">{item.title}</p>
                        <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-sm text-graphite">
                          {item.startTime && (
                            <span className="flex items-center gap-1">
                              <Clock className="size-3.5" aria-hidden /> {item.startTime}
                            </span>
                          )}
                          {item.location?.name && (
                            <span className="flex items-center gap-1">
                              <MapPin className="size-3.5" aria-hidden /> {item.location.name}
                            </span>
                          )}
                          {item.estimatedCost > 0 && <span>{formatPrice(item.estimatedCost)}</span>}
                          <span className="text-mist">{T.label}</span>
                        </p>
                        {item.notes && <p className="mt-1 text-sm text-mist">{item.notes}</p>}
                      </div>
                      {!readOnly && (
                        <div className="flex shrink-0 flex-col gap-0.5 sm:flex-row sm:items-start">
                          <div className="flex">
                            <IconBtn label={`Move “${item.title}” up`} disabled={index === 0} onClick={() => move(day, index, -1)} icon={ArrowUp} />
                            <IconBtn label={`Move “${item.title}” down`} disabled={index === items.length - 1} onClick={() => move(day, index, 1)} icon={ArrowDown} />
                          </div>
                          <div className="flex">
                            <IconBtn label={`Edit “${item.title}”`} onClick={() => open(day, item)} icon={Pencil} />
                            <IconBtn label={`Delete “${item.title}”`} onClick={() => remove(item)} icon={Trash2} danger />
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            ) : (
              <p className="px-5 py-6 text-sm text-mist">Nothing planned for this day yet.{!readOnly && ' Add an activity, a meal or a place to stay.'}</p>
            )}
          </section>
        )
      })}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.item ? 'Edit itinerary item' : 'Add to itinerary'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="item-form" loading={busy}>
              {editing?.item ? 'Save changes' : 'Add to itinerary'}
            </Button>
          </>
        }
      >
        <form id="item-form" onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormError message={form.formError} />
          </div>
          <TextField form={form} name="title" label="What" placeholder="Tea ceremony" className="sm:col-span-2" maxLength={100} />
          <SelectField form={form} name="day" label="Day">
            {Array.from({ length: trip.days }, (_, i) => (
              <option key={i} value={i + 1}>
                Day {i + 1} · {formatDate(addDays(trip.startDate, i), { weekday: 'short', year: undefined })}
              </option>
            ))}
          </SelectField>
          <SelectField form={form} name="type" label="Type">
            {Object.entries(ITEM_TYPES).map(([k, t]) => (
              <option key={k} value={k}>
                {t.label}
              </option>
            ))}
          </SelectField>
          <TextField form={form} name="startTime" label="Start time" type="time" optional />
          <TextField form={form} name="estimatedCost" label="Estimated cost (₹)" type="number" min="0" inputMode="numeric" optional />
          <TextField form={form} name="locationName" label="Place" placeholder="Camellia Garden, Higashiyama" optional className="sm:col-span-2" />
          <FieldShell id="coords" label="Map position" optional hint="Latitude and longitude put this item on the trip map." className="sm:col-span-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <input {...form.bind('lat')} className="field-input" type="number" step="any" placeholder="Latitude, e.g. 34.9979" aria-label="Latitude" />
                {form.errors.lat && <p className="mt-1 text-sm text-danger-500">{form.errors.lat}</p>}
              </div>
              <div>
                <input {...form.bind('lng')} className="field-input" type="number" step="any" placeholder="Longitude, e.g. 135.7804" aria-label="Longitude" />
                {form.errors.lng && <p className="mt-1 text-sm text-danger-500">{form.errors.lng}</p>}
              </div>
            </div>
          </FieldShell>
          <TextAreaField form={form} name="notes" label="Notes" rows={3} optional className="sm:col-span-2" maxLength={1000} />
        </form>
      </Modal>
    </div>
  )
}

function IconBtn({ label, onClick, icon: Icon, disabled, danger }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid size-8 place-items-center rounded-lg text-graphite hover:bg-ivory-100 disabled:opacity-30 ${danger ? 'hover:text-danger-500' : 'hover:text-navy-900'}`}
    >
      <Icon className="size-4" />
    </button>
  )
}
