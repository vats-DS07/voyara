import { lazy, Suspense, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pencil, Trash2, Download, CalendarDays, Users, Wallet, ListChecks, Ticket, NotebookPen } from 'lucide-react'
import { PageTitle, Tabs, StatusBadge, LoadingState, ErrorState } from '../../components/dashboard/kit'
import Button from '../../components/ui/Button'
import ItineraryBuilder from '../../components/trips/ItineraryBuilder'
import ExpenseManager from '../../components/trips/ExpenseManager'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { getTrip, deleteTrip } from '../../services/tripService'
import { downloadItineraryPdf } from '../../lib/pdf'
import { photo, formatDate, formatPrice } from '../../lib/format'

const TripMap = lazy(() => import('../../components/trips/TripMap'))

export default function TripDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { notify } = useToast()
  const confirm = useConfirm()
  const res = useResource(() => getTrip(id), [id])
  const [tab, setTab] = useState('itinerary')
  const [pdfBusy, setPdfBusy] = useState(false)

  if (res.loading) return <LoadingState />
  if (res.error && !res.data) return <ErrorState error={res.error} onRetry={res.reload} />
  const trip = res.data

  const remove = async () => {
    const ok = await confirm({
      title: `Delete “${trip.title}”?`,
      body: `This deletes the trip, its ${trip.itemCount} itinerary items and its expenses. Bookings are not affected. This cannot be undone.`,
      confirmLabel: 'Delete trip',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await deleteTrip(trip._id)
      notify('Trip deleted.', 'info')
      navigate('/traveller/trips')
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const pdf = async () => {
    setPdfBusy(true)
    try {
      await downloadItineraryPdf(trip)
      notify('Itinerary PDF downloaded.', 'success')
    } catch {
      notify('Could not create the PDF. Try again.', 'error')
    } finally {
      setPdfBusy(false)
    }
  }

  const locked = trip.status === 'completed' || trip.status === 'cancelled'

  return (
    <>
      <PageTitle
        back={{ to: '/traveller/trips', label: 'My trips' }}
        title={trip.title}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={pdf} loading={pdfBusy}>
              <Download className="size-4" /> Itinerary PDF
            </Button>
            <Button variant="outline" size="sm" to={`/traveller/trips/${trip._id}/edit`}>
              <Pencil className="size-4" /> Edit trip
            </Button>
            <Button variant="ghost" size="sm" onClick={remove}>
              <Trash2 className="size-4" /> Delete
            </Button>
          </>
        }
      >
        <div className="mt-5 grid gap-4 overflow-hidden rounded-[var(--radius-card)] border border-ivory-200 bg-white sm:grid-cols-[220px_1fr]">
          {trip.destinationInfo && <img src={photo(trip.destinationInfo.image, 600)} alt="" className="h-40 img-cover sm:h-full" />}
          <div className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={trip.status} />
              {trip.daysUntilStart > 0 && !locked && <span className="text-sm text-graphite">Starts in {trip.daysUntilStart} days</span>}
            </div>
            <p className="mt-2">
              <Link to={`/destinations/${trip.destination}`} className="font-display text-lg font-semibold hover:text-gold-700">
                {trip.destinationInfo?.name}, {trip.destinationInfo?.country}
              </Link>
            </p>
            <ul className="mt-3 grid gap-2 text-sm text-graphite sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <CalendarDays className="size-4 text-teal-500" aria-hidden /> {formatDate(trip.startDate)} – {formatDate(trip.endDate)} · {trip.days} days
              </li>
              <li className="flex items-center gap-2">
                <Users className="size-4 text-teal-500" aria-hidden /> {trip.travellers} travellers
              </li>
              <li className="flex items-center gap-2">
                <ListChecks className="size-4 text-teal-500" aria-hidden /> {trip.itemCount} plans · {formatPrice(trip.plannedCost)} estimated
              </li>
              <li className="flex items-center gap-2">
                <Wallet className="size-4 text-teal-500" aria-hidden /> {formatPrice(trip.spent)} spent{trip.budget ? ` of ${formatPrice(trip.budget)}` : ''}
              </li>
              {trip.booking && (
                <li className="flex items-center gap-2">
                  <Ticket className="size-4 text-teal-500" aria-hidden />
                  <Link to={`/traveller/bookings/${trip.booking}`} className="font-medium text-navy-900 underline decoration-ivory-300 underline-offset-4 hover:text-gold-700">
                    View linked booking
                  </Link>
                </li>
              )}
            </ul>
            {trip.notes && (
              <p className="mt-3 flex items-start gap-2 rounded-lg bg-ivory-50 p-3 text-sm text-graphite">
                <NotebookPen className="mt-0.5 size-4 shrink-0 text-gold-600" aria-hidden /> {trip.notes}
              </p>
            )}
          </div>
        </div>
      </PageTitle>

      <Tabs
        label="Trip sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'itinerary', label: 'Day-by-day itinerary', count: trip.itemCount },
          { value: 'map', label: 'Map' },
          { value: 'budget', label: 'Budget & expenses' },
        ]}
      />
      <div className="mt-6">
        {tab === 'itinerary' && (
          <>
            {locked && <p className="mb-4 rounded-lg bg-ivory-100 px-4 py-3 text-sm text-graphite">This trip is {trip.status}. Its itinerary is read-only.</p>}
            <ItineraryBuilder trip={trip} onChanged={res.reload} readOnly={locked} />
          </>
        )}
        {tab === 'map' && (
          <Suspense fallback={<LoadingState label="Loading map…" />}>
            <TripMap trip={trip} />
          </Suspense>
        )}
        {tab === 'budget' && <ExpenseManager trip={trip} />}
      </div>
    </>
  )
}
