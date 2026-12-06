import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, Trash2, ExternalLink, Circle } from 'lucide-react'
import { PageTitle, ResourceView, Empty, Tabs } from '../../components/dashboard/kit'
import Pagination from '../../components/ui/Pagination'
import Button from '../../components/ui/Button'
import useResource from '../../hooks/useResource'
import { listNotifications, markAllNotificationsRead, markNotificationRead, deleteNotification } from '../../services/accountService'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'

const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Notifications() {
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const res = useResource(() => listNotifications({ unread: filter === 'unread', page, limit: 10 }), [filter, page])
  const { notify } = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()

  const run = async (fn, message) => {
    try {
      await fn()
      res.reload()
      if (message) notify(message, 'success')
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  return (
    <>
      <PageTitle
        title="Notifications"
        body="Booking updates, review activity and messages from Voyara."
        actions={
          <Button variant="outline" size="sm" disabled={!res.data?.unreadCount} onClick={() => run(markAllNotificationsRead, 'All notifications marked as read.')}>
            <CheckCheck className="size-4" /> Mark all as read
          </Button>
        }
      />
      <Tabs
        label="Filter notifications"
        value={filter}
        onChange={(v) => {
          setFilter(v)
          setPage(1)
        }}
        tabs={[
          { value: 'all', label: 'All' },
          { value: 'unread', label: 'Unread', count: res.data?.unreadCount },
        ]}
      />
      <div className="mt-5">
        <ResourceView
          resource={res}
          isEmpty={(d) => !d.items.length}
          empty={<Empty icon={Bell} title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'} body="Updates about bookings and reviews will appear here." />}
        >
          {(d) => (
            <>
              <ul className="divide-y divide-ivory-200 overflow-hidden rounded-[var(--radius-card)] border border-ivory-200 bg-white">
                {d.items.map((n) => (
                  <li key={n._id} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-4 ${n.isRead ? '' : 'bg-gold-100/30'}`}>
                    <span className={`mt-1.5 hidden size-2.5 shrink-0 rounded-full sm:block ${n.isRead ? 'bg-ivory-300' : 'bg-gold-500'}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-navy-900">
                        {!n.isRead && <span className="sr-only">Unread: </span>}
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-[15px] text-graphite">{n.message}</p>
                      <p className="mt-1 text-xs text-mist">{when(n.createdAt)}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {n.link && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            if (!n.isRead) await markNotificationRead(n._id).catch(() => {})
                            navigate(n.link)
                          }}
                        >
                          <ExternalLink className="size-4" /> Open
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => run(() => markNotificationRead(n._id, !n.isRead))} aria-label={n.isRead ? `Mark “${n.title}” as unread` : `Mark “${n.title}” as read`}>
                        <Circle className={`size-4 ${n.isRead ? '' : 'fill-current'}`} /> {n.isRead ? 'Unread' : 'Read'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete “${n.title}”`}
                        onClick={async () => {
                          if (await confirm({ title: 'Delete this notification?', body: 'It will be removed from your list. This cannot be undone.', confirmLabel: 'Delete', tone: 'danger' }))
                            run(() => deleteNotification(n._id), 'Notification deleted.')
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination page={d.page} pageCount={d.totalPages} onChange={setPage} />
            </>
          )}
        </ResourceView>
      </div>
    </>
  )
}
