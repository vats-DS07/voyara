import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Map, Ticket, Heart, Wallet, Star, Receipt, Bell, UserCog, Package, CalendarClock, Inbox, BarChart3, Users, MapPinned,
  ShieldCheck, Settings, Menu, X, LogOut, ChevronDown, Globe, Compass,
} from 'lucide-react'
import Logo from '../ui/Logo'
import { useAuth, ROLE_LABEL } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import useResource from '../../hooks/useResource'
import { listNotifications, markNotificationRead } from '../../services/accountService'
import { USE_MOCK } from '../../services/api'

export const NAV = {
  traveller: [
    { to: '/traveller', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/traveller/trips', label: 'My trips', icon: Map },
    { to: '/traveller/bookings', label: 'Bookings', icon: Ticket },
    { to: '/traveller/saved', label: 'Saved', icon: Heart },
    { to: '/traveller/budget', label: 'Budget & expenses', icon: Wallet },
    { to: '/traveller/reviews', label: 'Reviews', icon: Star },
    { to: '/traveller/payments', label: 'Payments', icon: Receipt },
    { to: '/traveller/notifications', label: 'Notifications', icon: Bell, badge: true },
    { to: '/traveller/settings', label: 'Profile & settings', icon: UserCog },
  ],
  partner: [
    { to: '/partner', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/partner/packages', label: 'Packages', icon: Package },
    { to: '/partner/availability', label: 'Availability', icon: CalendarClock },
    { to: '/partner/bookings', label: 'Booking requests', icon: Inbox },
    { to: '/partner/reviews', label: 'Reviews', icon: Star },
    { to: '/partner/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/partner/notifications', label: 'Notifications', icon: Bell, badge: true },
    { to: '/partner/settings', label: 'Profile & settings', icon: UserCog },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'Users & partners', icon: Users },
    { to: '/admin/destinations', label: 'Destinations', icon: MapPinned },
    { to: '/admin/packages', label: 'Packages', icon: Package },
    { to: '/admin/bookings', label: 'Bookings', icon: Ticket },
    { to: '/admin/reviews', label: 'Review moderation', icon: ShieldCheck },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell, badge: true },
    { to: '/admin/settings', label: 'Platform settings', icon: Settings },
    { to: '/admin/account', label: 'My account', icon: UserCog },
  ],
}

function SideNav({ items, unread, onNavigate }) {
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-0.5">
      {items.map(({ to, label, icon: Icon, end, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-[15px] font-medium transition-colors ${
              isActive ? 'bg-navy-900 text-ivory-50' : 'text-graphite hover:bg-ivory-100 hover:text-navy-900'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon className={`size-[18px] shrink-0 ${isActive ? 'text-gold-300' : ''}`} aria-hidden />
              <span className="flex-1">{label}</span>
              {badge && unread > 0 && (
                <span className={`rounded-full px-1.5 text-xs font-semibold ${isActive ? 'bg-gold-500 text-navy-950' : 'bg-gold-100 text-gold-700'}`}>
                  {unread}
                  <span className="sr-only"> unread</span>
                </span>
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

function NotificationBell({ base, data, onOpenItem }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  const unread = data?.unreadCount || 0
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        className="relative grid size-10 place-items-center rounded-full text-navy-900 hover:bg-ivory-100"
      >
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute top-1.5 right-1.5 grid min-w-4 place-items-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-navy-950">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-card)] border border-ivory-200 bg-white shadow-lift">
          <div className="flex items-center justify-between border-b border-ivory-200 px-4 py-3">
            <p className="font-display font-semibold">Notifications</p>
            <Link to={`${base}/notifications`} onClick={() => setOpen(false)} className="text-sm font-medium text-teal-600 hover:text-teal-700">
              See all
            </Link>
          </div>
          {data?.items?.length ? (
            <ul className="max-h-80 divide-y divide-ivory-200 overflow-y-auto">
              {data.items.slice(0, 5).map((n) => (
                <li key={n._id}>
                  <button
                    onClick={() => {
                      setOpen(false)
                      onOpenItem(n)
                    }}
                    className="flex w-full gap-3 px-4 py-3 text-left hover:bg-ivory-50"
                  >
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-gold-500'}`} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-navy-900">{n.title}</span>
                      <span className="line-clamp-2 block text-sm text-graphite">{n.message}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-mist">No notifications yet.</p>
          )}
        </div>
      )}
    </div>
  )
}

export default function DashboardLayout() {
  const { user, logout } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [drawerOn, setDrawerOn] = useState(null)
  const drawer = drawerOn === pathname
  const [menu, setMenu] = useState(false)
  const menuRef = useRef(null)
  const items = NAV[user.role]
  const base = `/${user.role}`
  const notifications = useResource(() => listNotifications({ limit: 5, quiet: true }), [user._id])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  useEffect(() => {
    if (!menu) return
    const close = (e) => !menuRef.current?.contains(e.target) && setMenu(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menu])

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [drawer])

  const signOut = () => {
    logout()
    notify('You have signed out.', 'info')
    navigate('/')
  }

  const openNotification = async (n) => {
    if (!n.isRead) await markNotificationRead(n._id).catch(() => {})
    notifications.reload()
    if (n.link) navigate(n.link)
  }

  const unread = notifications.data?.unreadCount || 0

  const sidebar = (onNavigate) => (
    <div className="flex h-full flex-col">
      <div className="flex h-[68px] items-center px-5">
        <Logo />
      </div>
      <div className="px-3">
        <p className="px-3 pt-2 pb-2 text-xs font-medium text-mist">{ROLE_LABEL[user.role]} workspace</p>
        <SideNav items={items} unread={unread} onNavigate={onNavigate} />
      </div>
      <div className="mt-auto space-y-1 border-t border-ivory-200 p-3">
        {user.role === 'traveller' && (
          <Link to="/destinations" className="flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-[15px] font-medium text-graphite hover:bg-ivory-100 hover:text-navy-900">
            <Compass className="size-[18px]" aria-hidden /> Explore destinations
          </Link>
        )}
        <Link to="/" className="flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-[15px] font-medium text-graphite hover:bg-ivory-100 hover:text-navy-900">
          <Globe className="size-[18px]" aria-hidden /> Voyara website
        </Link>
        <button onClick={signOut} className="flex w-full items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-[15px] font-medium text-graphite hover:bg-ivory-100 hover:text-navy-900">
          <LogOut className="size-[18px]" aria-hidden /> Sign out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-dvh bg-ivory-50">
      <a href="#dash-main" className="sr-only z-[60] rounded-md bg-navy-900 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 hidden w-[264px] border-r border-ivory-200 bg-white lg:block">{sidebar()}</aside>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/50" onClick={() => setDrawerOn(null)} aria-hidden />
          <div id="dash-drawer" className="absolute inset-y-0 left-0 w-[min(300px,85vw)] overflow-y-auto bg-white shadow-lift">
            <button onClick={() => setDrawerOn(null)} className="absolute top-4 right-3 grid size-9 place-items-center rounded-lg hover:bg-ivory-100" aria-label="Close menu">
              <X className="size-5" />
            </button>
            {sidebar(() => setDrawerOn(null))}
          </div>
        </div>
      )}

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-40 flex h-[68px] items-center gap-3 border-b border-ivory-200 bg-ivory-50/92 px-4 backdrop-blur-md sm:px-6 lg:px-10">
          <button onClick={() => setDrawerOn(pathname)} className="grid size-10 place-items-center rounded-lg lg:hidden" aria-label="Open menu" aria-expanded={drawer} aria-controls="dash-drawer">
            <Menu className="size-6" />
          </button>
          <div className="lg:hidden">
            <Logo className="[&>span]:hidden sm:[&>span]:inline" />
          </div>
          {USE_MOCK && (
            <span className="hidden rounded-full border border-gold-300 bg-gold-100 px-3 py-1 text-xs font-medium text-gold-700 md:inline" title="Data is stored in this browser until the backend is connected">
              Preview mode · demo data in this browser
            </span>
          )}
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <NotificationBell base={base} data={notifications.data} onOpenItem={openNotification} />
            <div className="relative" ref={menuRef}>
              <button onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="menu" className="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 hover:bg-ivory-100">
                <span className="grid size-8 place-items-center rounded-full bg-gold-500 font-display text-sm font-bold text-navy-950">{user.name.charAt(0)}</span>
                <span className="hidden text-sm font-medium sm:inline">{user.name.split(' ')[0]}</span>
                <ChevronDown className="size-4 opacity-60" aria-hidden />
              </button>
              {menu && (
                <div role="menu" className="absolute right-0 mt-2 w-60 rounded-[var(--radius-card)] border border-ivory-200 bg-white p-2 shadow-lift">
                  <div className="border-b border-ivory-200 px-3 pt-2 pb-3">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-mist">{user.email}</p>
                  </div>
                  <Link role="menuitem" to={user.role === 'admin' ? '/admin/account' : `${base}/settings`} onClick={() => setMenu(false)} className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-ivory-100">
                    <UserCog className="size-4" /> Profile & settings
                  </Link>
                  <button role="menuitem" onClick={signOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-ivory-100">
                    <LogOut className="size-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main id="dash-main" className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
