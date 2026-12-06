import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarPlus, Trash2, Lock, Unlock, Save, CalendarClock } from 'lucide-react'
import { PageTitle, Panel, LoadingState, Empty, StatusBadge } from '../../components/dashboard/kit'
import { FieldShell, FormError } from '../../components/ui/form'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { listMyPackages, getMyPackage, addDeparture, updateDeparture, deleteDeparture } from '../../services/partnerService'
import { formatDate, addDays } from '../../lib/format'

export default function Availability() {
  const [params, setParams] = useSearchParams()
  const packages = useResource(() => listMyPackages({ limit: 100 }), [])
  const list = (packages.data?.items || []).filter((p) => p.status !== 'archived')
  const selectedId = params.get('package') || list[0]?._id

  return (
    <>
      <PageTitle title="Availability" body="Add departure dates, set seats and close departures you can no longer run. Seats booked are updated automatically." />
      {packages.loading ? (
        <LoadingState />
      ) : !list.length ? (
        <Empty icon={CalendarClock} title="No packages yet" body="Create a package first, then add its departure dates here." action={<Button to="/partner/packages/new">Create a package</Button>} />
      ) : (
        <>
          <div className="mb-6 max-w-md">
            <label htmlFor="avail-pkg" className="field-label">
              Package
            </label>
            <select id="avail-pkg" className="field-input" value={selectedId} onChange={(e) => setParams({ package: e.target.value })}>
              {list.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.title} ({p.status.replace('_', ' ')})
                </option>
              ))}
            </select>
          </div>
          {selectedId && <Departures key={selectedId} id={selectedId} />}
        </>
      )}
    </>
  )
}

function Departures({ id }) {
  const res = useResource(() => getMyPackage(id), [id])
  const { notify } = useToast()
  const confirm = useConfirm()
  const [form, setForm] = useState({ startDate: '', seatsTotal: '' })
  const [errors, setErrors] = useState({})
  const [adding, setAdding] = useState(false)
  const [seatEdits, setSeatEdits] = useState({})
  const today = new Date().toISOString().slice(0, 10)

  if (res.loading) return <LoadingState />
  if (res.error) return <FormError message={res.error.message} />
  const p = res.data
  const deps = [...p.departures].sort((a, b) => a.startDate.localeCompare(b.startDate))

  const act = async (fn, msg) => {
    try {
      await fn()
      notify(msg, 'success')
      res.reload()
      return true
    } catch (err) {
      notify(err.message, 'error')
      return false
    }
  }

  const add = async (e) => {
    e.preventDefault()
    setAdding(true)
    try {
      await addDeparture(id, form)
      notify(`Departure on ${formatDate(form.startDate)} added.`, 'success')
      setForm({ startDate: '', seatsTotal: '' })
      setErrors({})
      res.reload()
    } catch (err) {
      setErrors(err.errors || { form: err.message })
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
      <Panel title={`Departures for ${p.title}`} action={<StatusBadge status={p.status} />} padded={false}>
        {deps.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <caption className="sr-only">Departures</caption>
              <thead className="bg-ivory-50 text-xs text-graphite">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Dates</th>
                  <th scope="col" className="px-4 py-3 font-medium">Seats (booked / total)</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200">
                {deps.map((d) => {
                  const past = d.startDate <= today
                  const edit = seatEdits[d.id] ?? String(d.seatsTotal)
                  const bookings = p.bookingsByDeparture?.[d.id] || 0
                  return (
                    <tr key={d.id} className={past ? 'text-mist' : ''}>
                      <td className="px-4 py-3">
                        <span className="font-medium text-navy-900">{formatDate(d.startDate)}</span>
                        <span className="block text-xs">to {formatDate(addDays(d.startDate, p.durationDays - 1))}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums">{d.seatsBooked} /</span>
                          {past ? (
                            <span className="tabular-nums">{d.seatsTotal}</span>
                          ) : (
                            <>
                              <label className="sr-only" htmlFor={`seats-${d.id}`}>
                                Total seats for {formatDate(d.startDate)}
                              </label>
                              <input id={`seats-${d.id}`} type="number" min={Math.max(1, d.seatsBooked)} max={p.maxGroupSize} className="field-input w-20 px-2 py-1.5" value={edit} onChange={(e) => setSeatEdits((s) => ({ ...s, [d.id]: e.target.value }))} />
                              {edit !== String(d.seatsTotal) && (
                                <Button size="sm" variant="ghost" aria-label="Save seats" onClick={async () => (await act(() => updateDeparture(id, d.id, { seatsTotal: edit }), 'Seats updated.')) && setSeatEdits((s) => ({ ...s, [d.id]: undefined }))}>
                                  <Save className="size-4" />
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                        <span className="text-xs">{d.seatsLeft} left</span>
                      </td>
                      <td className="px-4 py-3">{past ? <span className="text-xs">Past</span> : d.isOpen ? <StatusBadge status="active" /> : <span className="rounded-full bg-ivory-100 px-2.5 py-1 text-xs font-medium text-graphite">Closed</span>}</td>
                      <td className="px-4 py-3 text-right">
                        {!past && (
                          <span className="inline-flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={async () => {
                                if (d.isOpen && !(await confirm({ title: 'Close this departure?', body: 'Travellers will no longer be able to book it. Existing bookings stay.', confirmLabel: 'Close departure' }))) return
                                act(() => updateDeparture(id, d.id, { isOpen: !d.isOpen }), d.isOpen ? 'Departure closed.' : 'Departure reopened.')
                              }}
                            >
                              {d.isOpen ? <Lock className="size-4" /> : <Unlock className="size-4" />} {d.isOpen ? 'Close' : 'Reopen'}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={bookings > 0}
                              title={bookings ? 'Has bookings — close it instead' : 'Delete departure'}
                              aria-label={`Delete departure on ${formatDate(d.startDate)}`}
                              onClick={async () => {
                                if (await confirm({ title: 'Delete this departure?', body: 'It has no bookings and will be removed permanently.', confirmLabel: 'Delete departure', tone: 'danger' }))
                                  act(() => deleteDeparture(id, d.id), 'Departure deleted.')
                              }}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-mist">No departures yet. Add your first date.</p>
        )}
      </Panel>

      <Panel title="Add a departure">
        <form onSubmit={add} noValidate className="space-y-4">
          <FormError message={errors.form} />
          <FieldShell id="dep-date" label="Start date" error={errors.startDate} hint={form.startDate ? `Ends ${formatDate(addDays(form.startDate, p.durationDays - 1))}` : undefined}>
            <input id="dep-date" type="date" className="field-input" min={addDays(today, 1).toISOString().slice(0, 10)} value={form.startDate} onChange={(e) => (setForm((f) => ({ ...f, startDate: e.target.value })), setErrors({}))} aria-invalid={errors.startDate ? true : undefined} aria-describedby={errors.startDate ? 'dep-date-error' : undefined} />
          </FieldShell>
          <FieldShell id="dep-seats" label="Seats" error={errors.seatsTotal} hint={`Up to ${p.maxGroupSize} (the package group size)`}>
            <input id="dep-seats" type="number" min="1" max={p.maxGroupSize} className="field-input" value={form.seatsTotal} onChange={(e) => (setForm((f) => ({ ...f, seatsTotal: e.target.value })), setErrors({}))} aria-invalid={errors.seatsTotal ? true : undefined} aria-describedby={errors.seatsTotal ? 'dep-seats-error' : undefined} />
          </FieldShell>
          <Button type="submit" className="w-full" loading={adding}>
            <CalendarPlus className="size-4" /> Add departure
          </Button>
          {p.status === 'draft' && <p className="text-xs text-mist">Once a date is added you can submit this draft for review from Packages.</p>}
        </form>
      </Panel>
    </div>
  )
}
