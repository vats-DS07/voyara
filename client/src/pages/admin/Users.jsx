import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Users as UsersIcon, Search, BadgeCheck, Ban, RotateCcw } from 'lucide-react'
import { PageTitle, Tabs, ResourceView, Empty, StatusBadge, DataTable, FilterBar } from '../../components/dashboard/kit'
import Pagination from '../../components/ui/Pagination'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { useAuth, ROLE_LABEL } from '../../context/AuthContext'
import { listUsers, setUserStatus, setPartnerVerified } from '../../services/adminService'
import { formatDate } from '../../lib/format'

export default function AdminUsers() {
  const [params, setParams] = useSearchParams()
  const role = params.get('role') || ''
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const res = useResource(() => listUsers({ role, status, q, page, limit: 10 }), [role, status, q, page])
  const { user: me } = useAuth()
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
      <PageTitle title="Users & partners" body="Search accounts, suspend misuse and verify travel partners." />
      <Tabs
        label="Role"
        value={role}
        onChange={(v) => {
          setParams(v ? { role: v } : {})
          setPage(1)
        }}
        tabs={[
          { value: '', label: 'Everyone' },
          { value: 'traveller', label: 'Travellers' },
          { value: 'partner', label: 'Travel partners' },
          { value: 'admin', label: 'Admins' },
        ]}
      />
      <div className="mt-5">
        <FilterBar>
          <div className="relative flex-1">
            <label htmlFor="u-q" className="sr-only">
              Search users
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mist" aria-hidden />
            <input
              id="u-q"
              className="field-input pl-10"
              placeholder="Name, email or business"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <label htmlFor="u-status" className="sr-only">
            Status
          </label>
          <select
            id="u-status"
            className="field-input sm:w-44"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(1)
            }}
          >
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </FilterBar>
        <ResourceView resource={res} isEmpty={(d) => !d.items.length} empty={<Empty icon={UsersIcon} title="No accounts match" body="Try another search or filter." />}>
          {(d) => (
            <>
              <DataTable
                caption="Users"
                rows={d.items}
                columns={[
                  {
                    key: 'name',
                    label: 'Account',
                    render: (u) => (
                      <span>
                        <span className="flex items-center gap-1 font-medium">
                          {u.partnerProfile?.businessName || u.name}
                          {u.partnerProfile?.verified && <BadgeCheck className="size-4 text-teal-500" aria-label="Verified partner" />}
                        </span>
                        <span className="block text-xs text-mist">{u.email}</span>
                      </span>
                    ),
                  },
                  { key: 'role', label: 'Role', render: (u) => ROLE_LABEL[u.role] },
                  { key: 'joined', label: 'Joined', render: (u) => formatDate(u.createdAt) },
                  { key: 'usage', label: 'Activity', render: (u) => (u.role === 'partner' ? `${u.packageCount} packages · ${u.bookingCount} bookings` : u.role === 'traveller' ? `${u.bookingCount} bookings` : '—') },
                  { key: 'status', label: 'Status', render: (u) => <StatusBadge status={u.status} /> },
                  {
                    key: 'actions',
                    label: 'Actions',
                    align: 'right',
                    render: (u) =>
                      u.role === 'admin' || u._id === me._id ? (
                        <span className="text-xs text-mist">—</span>
                      ) : (
                        <span className="inline-flex flex-wrap justify-end gap-1">
                          {u.role === 'partner' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => act(() => setPartnerVerified(u._id, !u.partnerProfile?.verified), u.partnerProfile?.verified ? 'Verification removed.' : `${u.name} is now verified.`)}
                            >
                              <BadgeCheck className="size-4" /> {u.partnerProfile?.verified ? 'Unverify' : 'Verify'}
                            </Button>
                          )}
                          {u.status === 'active' ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={async () => {
                                if (await confirm({ title: `Suspend ${u.name}?`, body: 'They will be signed out and cannot sign in until reactivated. Their data is kept.', confirmLabel: 'Suspend account', tone: 'danger' }))
                                  act(() => setUserStatus(u._id, 'suspended'), `${u.name} suspended.`)
                              }}
                            >
                              <Ban className="size-4" /> Suspend
                            </Button>
                          ) : (
                            <Button size="sm" variant="ghost" onClick={() => act(() => setUserStatus(u._id, 'active'), `${u.name} reactivated.`)}>
                              <RotateCcw className="size-4" /> Reactivate
                            </Button>
                          )}
                        </span>
                      ),
                  },
                ]}
              />
              <Pagination page={d.page} pageCount={d.totalPages} onChange={setPage} />
            </>
          )}
        </ResourceView>
      </div>
    </>
  )
}
