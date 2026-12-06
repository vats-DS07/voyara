import { useState } from 'react'
import { Plus, MapPinned, Search, Pencil, EyeOff, Eye, Trash2 } from 'lucide-react'
import { PageTitle, ResourceView, Empty, StatusBadge, DataTable, FilterBar } from '../../components/dashboard/kit'
import Pagination from '../../components/ui/Pagination'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { adminListDestinations, setDestinationActive, deleteDestination } from '../../services/adminService'
import { photo, formatPrice } from '../../lib/format'

export default function AdminDestinations() {
  const [q, setQ] = useState('')
  const [active, setActive] = useState('')
  const [page, setPage] = useState(1)
  const res = useResource(() => adminListDestinations({ q, active, page, limit: 8 }), [q, active, page])
  const { notify } = useToast()
  const confirm = useConfirm()

  const act = async (fn, msg) => {
    try {
      await fn()
      notify(msg, 'success')
      res.reload()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  return (
    <>
      <PageTitle
        title="Destinations"
        body="The catalogue travellers explore. Inactive destinations are hidden from the public site."
        actions={
          <Button to="/admin/destinations/new">
            <Plus className="size-4" /> Add destination
          </Button>
        }
      />
      <FilterBar>
        <div className="relative flex-1">
          <label htmlFor="d-q" className="sr-only">
            Search destinations
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mist" aria-hidden />
          <input id="d-q" className="field-input pl-10" placeholder="Name or country" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
        </div>
        <label htmlFor="d-active" className="sr-only">
          Visibility
        </label>
        <select id="d-active" className="field-input sm:w-44" value={active} onChange={(e) => (setActive(e.target.value), setPage(1))}>
          <option value="">All</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </FilterBar>
      <ResourceView resource={res} isEmpty={(d) => !d.items.length} empty={<Empty icon={MapPinned} title="No destinations match" body="Try another search, or add a destination." />}>
        {(d) => (
          <>
            <DataTable
              caption="Destinations"
              rows={d.items}
              columns={[
                {
                  key: 'name',
                  label: 'Destination',
                  render: (x) => (
                    <span className="flex items-center gap-3">
                      <img src={photo(x.images[0], 120)} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                      <span>
                        <span className="block font-medium">{x.name}</span>
                        <span className="block text-xs text-mist">
                          {x.country} · {x.continent}
                        </span>
                      </span>
                    </span>
                  ),
                },
                { key: 'pk', label: 'Packages', align: 'right', render: (x) => x.packageCount },
                { key: 'price', label: 'From', align: 'right', render: (x) => (x.startingPrice ? formatPrice(x.startingPrice) : '—') },
                { key: 'feat', label: 'Featured', render: (x) => (x.featured ? 'Yes' : 'No') },
                { key: 'status', label: 'Visibility', render: (x) => <StatusBadge status={x.isActive ? 'active' : 'hidden'} /> },
                {
                  key: 'actions',
                  label: 'Actions',
                  align: 'right',
                  render: (x) => (
                    <span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" to={`/admin/destinations/${x._id}/edit`} aria-label={`Edit ${x.name}`}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={x.isActive ? `Hide ${x.name}` : `Show ${x.name}`}
                        onClick={async () => {
                          if (x.isActive && !(await confirm({ title: `Hide ${x.name}?`, body: 'It disappears from the public catalogue. Existing trips and packages are kept.', confirmLabel: 'Hide destination' }))) return
                          act(() => setDestinationActive(x._id, !x.isActive), x.isActive ? `${x.name} hidden.` : `${x.name} is visible again.`)
                        }}
                      >
                        {x.isActive ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${x.name}`}
                        onClick={async () => {
                          if (await confirm({ title: `Delete ${x.name}?`, body: 'Deletion is permanent and only allowed when no packages or trips use it. Hiding is usually better.', confirmLabel: 'Delete destination', tone: 'danger' }))
                            act(() => deleteDestination(x._id), `${x.name} deleted.`)
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </span>
                  ),
                },
              ]}
            />
            <Pagination page={d.page} pageCount={d.totalPages} onChange={setPage} />
          </>
        )}
      </ResourceView>
    </>
  )
}
