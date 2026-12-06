import { useState } from 'react'
import { Plus, Pencil, Trash2, Wallet } from 'lucide-react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { TextField, SelectField, FormError } from '../ui/form'
import { DataTable, Empty, LoadingState, ErrorState } from '../dashboard/kit'
import useForm from '../../hooks/useForm'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { listExpenses, addExpense, updateExpense, deleteExpense, EXPENSE_CATEGORIES } from '../../services/tripService'
import { formatPrice, formatDate, dateOnly } from '../../lib/format'

const LABEL = { stay: 'Stay', transport: 'Transport', food: 'Food & drink', activities: 'Activities', shopping: 'Shopping', other: 'Other' }

/** Budget summary + expense log for one trip. */
export default function ExpenseManager({ trip }) {
  const res = useResource(() => listExpenses(trip._id), [trip._id])
  const { notify } = useToast()
  const confirm = useConfirm()
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const form = useForm({ title: '', category: 'food', amount: '', date: '', notes: '' })

  const open = (e) => {
    form.reset(e ? { title: e.title, category: e.category, amount: String(e.amount), date: dateOnly(e.date), notes: e.notes || '' } : { title: '', category: 'food', amount: '', date: new Date().toISOString().slice(0, 10), notes: '' })
    setEditing(e || {})
  }
  const save = async (ev) => {
    ev.preventDefault()
    setBusy(true)
    try {
      if (editing._id) await updateExpense(trip._id, editing._id, form.values)
      else await addExpense(trip._id, form.values)
      notify(editing._id ? 'Expense updated.' : 'Expense added.', 'success')
      setEditing(null)
      res.reload()
    } catch (err) {
      form.applyError(err)
    } finally {
      setBusy(false)
    }
  }
  const remove = async (e) => {
    if (!(await confirm({ title: `Delete “${e.title}”?`, body: `${formatPrice(e.amount)} will be removed from this trip's spending.`, confirmLabel: 'Delete expense', tone: 'danger' }))) return
    try {
      await deleteExpense(trip._id, e._id)
      notify('Expense deleted.', 'info')
      res.reload()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  if (res.loading) return <LoadingState />
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />
  const { items, summary } = res.data
  const pct = summary.budget ? Math.round((summary.spent / summary.budget) * 100) : null
  const maxCat = Math.max(1, ...summary.byCategory.map((c) => c.total))
  const outsideDates = (d) => dateOnly(d) < dateOnly(trip.startDate) || dateOnly(d) > dateOnly(trip.endDate)

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Figure label="Budget" value={summary.budget ? formatPrice(summary.budget) : 'Not set'} hint={!summary.budget ? 'Set it from Edit trip' : undefined} />
        <Figure label="Spent" value={formatPrice(summary.spent)} hint={pct != null ? `${pct}% of budget` : undefined} />
        <Figure label={summary.remaining < 0 ? 'Over budget' : 'Remaining'} value={formatPrice(Math.abs(summary.remaining))} tone={summary.remaining < 0 ? 'danger' : 'teal'} />
      </div>
      {summary.budget > 0 && (
        <div>
          <div className="h-2.5 overflow-hidden rounded-full bg-ivory-100" role="progressbar" aria-label="Budget used" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className={`h-full rounded-full ${pct > 100 ? 'bg-danger-500' : 'bg-teal-500'}`} style={{ width: `${Math.min(100, pct)}%` }} />
          </div>
          <p className="mt-2 text-sm text-graphite">
            Planned itinerary costs: {formatPrice(trip.plannedCost)}. Logged expenses: {formatPrice(summary.spent)}.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
        <section aria-labelledby="by-cat" className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5">
          <h3 id="by-cat" className="font-display font-semibold">
            Spending by category
          </h3>
          <ul className="mt-4 space-y-3">
            {summary.byCategory.map((c) => (
              <li key={c.category}>
                <div className="flex justify-between text-sm">
                  <span>{LABEL[c.category]}</span>
                  <span className="font-medium tabular-nums">{formatPrice(c.total)}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-ivory-100">
                  <div className="h-full rounded-full bg-navy-700" style={{ width: `${(c.total / maxCat) * 100}%`, minWidth: c.total ? 4 : 0 }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="exp-list">
          <div className="mb-3 flex items-center justify-between">
            <h3 id="exp-list" className="font-display font-semibold">
              Expenses ({items.length})
            </h3>
            <Button size="sm" onClick={() => open(null)}>
              <Plus className="size-4" /> Add expense
            </Button>
          </div>
          {items.length ? (
            <DataTable
              caption="Expenses"
              rows={items}
              columns={[
                { key: 'date', label: 'Date', render: (e) => <span className={outsideDates(e.date) ? 'text-mist' : ''}>{formatDate(e.date, { year: undefined })}</span> },
                { key: 'title', label: 'What', render: (e) => <span className="font-medium">{e.title}</span> },
                { key: 'cat', label: 'Category', render: (e) => LABEL[e.category] },
                { key: 'amount', label: 'Amount', align: 'right', render: (e) => formatPrice(e.amount) },
                {
                  key: 'actions',
                  label: 'Actions',
                  align: 'right',
                  render: (e) => (
                    <span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => open(e)} aria-label={`Edit ${e.title}`}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(e)} aria-label={`Delete ${e.title}`}>
                        <Trash2 className="size-4" />
                      </Button>
                    </span>
                  ),
                },
              ]}
            />
          ) : (
            <Empty icon={Wallet} title="No expenses logged" body="Log flights, stays and meals to see where the budget goes." />
          )}
        </section>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?._id ? 'Edit expense' : 'Add an expense'}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="expense-form" loading={busy}>
              Save expense
            </Button>
          </>
        }
      >
        <form id="expense-form" onSubmit={save} noValidate className="space-y-4">
          <FormError message={form.formError} />
          <TextField form={form} name="title" label="What was it for" placeholder="Dinner in Gion" maxLength={80} />
          <div className="grid grid-cols-2 gap-4">
            <TextField form={form} name="amount" label="Amount (₹)" type="number" min="1" inputMode="numeric" />
            <SelectField form={form} name="category" label="Category">
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {LABEL[c]}
                </option>
              ))}
            </SelectField>
          </div>
          <TextField form={form} name="date" label="Date" type="date" hint={form.values.date && outsideDates(form.values.date) ? 'This date is outside the trip dates — fine for bookings made in advance.' : undefined} />
        </form>
      </Modal>
    </div>
  )
}

function Figure({ label, value, hint, tone }) {
  const color = tone === 'danger' ? 'text-danger-500' : tone === 'teal' ? 'text-teal-600' : 'text-navy-900'
  return (
    <div className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5">
      <p className="text-sm text-graphite">{label}</p>
      <p className={`mt-1 font-display text-2xl font-semibold tabular-nums ${color}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-mist">{hint}</p>}
    </div>
  )
}
