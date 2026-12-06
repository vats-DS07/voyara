import { useState } from 'react'
import { Wallet } from 'lucide-react'
import { PageTitle, ResourceView, Empty } from '../../components/dashboard/kit'
import ExpenseManager from '../../components/trips/ExpenseManager'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { listTrips } from '../../services/tripService'
import { formatPrice, formatDate } from '../../lib/format'

export default function Budget() {
  const trips = useResource(() => listTrips(), [])
  const [selected, setSelected] = useState('')

  return (
    <>
      <PageTitle title="Budget & expenses" body="Track what each trip costs against the budget you set." />
      <ResourceView
        resource={trips}
        isEmpty={(d) => !d.length}
        empty={<Empty icon={Wallet} title="No trips to budget yet" body="Create a trip with a budget, then log expenses against it." action={<Button to="/traveller/trips/new">Plan a trip</Button>} />}
      >
        {(list) => {
          const tripId = selected || list.find((t) => t.status !== 'completed')?._id || list[0]._id
          const trip = list.find((t) => t._id === tripId)
          const totalBudget = list.reduce((s, t) => s + (t.budget || 0), 0)
          const totalSpent = list.reduce((s, t) => s + t.spent, 0)
          return (
            <>
              <div className="mb-6 flex flex-col gap-4 rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="w-full sm:max-w-sm">
                  <label htmlFor="budget-trip" className="field-label">
                    Trip
                  </label>
                  <select id="budget-trip" className="field-input" value={tripId} onChange={(e) => setSelected(e.target.value)}>
                    {list.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.title} · {formatDate(t.startDate, { year: 'numeric' })}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-sm text-graphite">
                  All trips: <span className="font-semibold text-navy-900">{formatPrice(totalSpent)}</span> spent of {formatPrice(totalBudget)} budgeted
                </p>
              </div>
              {trip && <ExpenseManager key={trip._id} trip={trip} />}
            </>
          )
        }}
      </ResourceView>
    </>
  )
}
