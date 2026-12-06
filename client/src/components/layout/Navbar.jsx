import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, LogOut, ChevronDown, Heart, LayoutDashboard } from 'lucide-react'
import Logo from '../ui/Logo'
import Button from '../ui/Button'
import { useAuth, ROLE_HOME, ROLE_LABEL } from '../../context/AuthContext'
import { useSaved } from '../../context/SavedContext'
import { useToast } from '../../context/ToastContext'

const LINKS = [
  { to: '/destinations', label: 'Destinations' },
  { to: '/packages', label: 'Packages' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]


export default function Navbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { count: savedCount } = useSaved()
  const { notify } = useToast()
  const [scrolled, setScrolled] = useState(false)
  // Menus remember the path they were opened on, so they close on navigation.
  const [openOn, setOpenOn] = useState(null)
  const [menuOn, setMenuOn] = useState(null)
  const open = openOn === pathname
  const menu = menuOn === pathname
  const setOpen = (fn) => setOpenOn(fn(open) ? pathname : null)
  const setMenu = (v) => setMenuOn((typeof v === 'function' ? v(menu) : v) ? pathname : null)
  const menuRef = useRef(null)

  // Transparent over the home hero, solid everywhere else.
  const overHero = pathname === '/' && !scrolled && !open

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  useEffect(() => {
    if (!menu) return
    const close = (e) => !menuRef.current?.contains(e.target) && setMenuOn(null)
    const esc = (e) => e.key === 'Escape' && setMenuOn(null)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [menu])

  const handleLogout = () => {
    logout()
    notify('You have signed out.', 'info')
    navigate('/')
  }

  const linkTone = overHero ? 'text-ivory-50/85 hover:text-white' : 'text-graphite hover:text-navy-900'
  const activeTone = overHero ? 'text-white' : 'text-navy-900'

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,border-color] duration-300 ${
        overHero ? 'border-b border-transparent bg-transparent' : 'border-b border-ivory-200 bg-ivory-50/92 backdrop-blur-md'
      }`}
    >
      <nav className="container-page flex h-[72px] items-center justify-between gap-6" aria-label="Main">
        <Logo tone={overHero ? 'light' : 'dark'} />

        <ul className="hidden items-center gap-8 md:flex">
          {LINKS.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                className={({ isActive }) =>
                  `relative py-2 text-[15px] font-medium transition-colors ${isActive ? activeTone : linkTone} ${
                    isActive ? 'after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:bg-gold-500' : ''
                  }`
                }
              >
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenu((m) => !m)}
                aria-expanded={menu}
                aria-haspopup="menu"
                className={`flex items-center gap-2.5 rounded-full py-1 pr-2 pl-1 transition-colors ${
                  overHero ? 'text-white hover:bg-white/10' : 'hover:bg-ivory-100'
                }`}
              >
                <span className="grid size-8 place-items-center rounded-full bg-gold-500 font-display text-sm font-bold text-navy-950">
                  {user.name.charAt(0)}
                </span>
                <span className="text-sm font-medium">{user.name.split(' ')[0]}</span>
                <ChevronDown className="size-4 opacity-70" />
              </button>
              {menu && (
                <div role="menu" className="absolute right-0 mt-2 w-64 rounded-[var(--radius-card)] border border-ivory-200 bg-white p-2 shadow-lift">
                  <div className="border-b border-ivory-200 px-3 pt-2 pb-3">
                    <p className="truncate text-sm font-semibold text-navy-900">{user.name}</p>
                    <p className="truncate text-xs text-mist">{user.email}</p>
                    <p className="mt-1.5 text-xs font-medium text-teal-600">{ROLE_LABEL[user.role]}</p>
                  </div>
                  <Link role="menuitem" to={ROLE_HOME[user.role]} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-navy-900 hover:bg-ivory-100">
                    <LayoutDashboard className="size-4" /> My dashboard
                  </Link>
                  <button
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-navy-900 hover:bg-ivory-100"
                  >
                    <LogOut className="size-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <NavLink to="/login" className={`px-2 text-[15px] font-medium transition-colors ${linkTone}`}>
                Sign in
              </NavLink>
              <Button to="/register" variant={overHero ? 'light' : 'primary'} size="sm" className="h-10 px-4">
                Start planning
              </Button>
            </>
          )}
          {savedCount > 0 && (
            <Link to="/traveller/saved" className={`flex items-center gap-1 text-sm ${overHero ? 'text-ivory-50' : 'text-graphite'}`} title="Saved items">
              <Heart className="size-4 fill-gold-500 text-gold-500" aria-hidden />
              {savedCount}
              <span className="sr-only">saved items</span>
            </Link>
          )}
        </div>

        <button
          className={`grid size-10 place-items-center rounded-lg md:hidden ${overHero ? 'text-white' : 'text-navy-900'}`}
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </nav>

      {open && (
        <div id="mobile-nav" className="h-[calc(100dvh-72px)] overflow-y-auto border-t border-ivory-200 bg-ivory-50 md:hidden">
          <ul className="container-page flex flex-col py-4">
            {LINKS.map((l) => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  className={({ isActive }) =>
                    `block border-b border-ivory-200 py-4 font-display text-2xl font-semibold ${isActive ? 'text-navy-900' : 'text-graphite'}`
                  }
                >
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="container-page flex flex-col gap-3 pb-10">
            {user ? (
              <>
                <p className="text-sm text-graphite">
                  Signed in as <span className="font-semibold text-navy-900">{user.name}</span> · {ROLE_LABEL[user.role]}
                </p>
                <Button to={ROLE_HOME[user.role]}>
                  <LayoutDashboard className="size-4" /> My dashboard
                </Button>
                <Button variant="outline" onClick={handleLogout}>
                  <LogOut className="size-4" /> Sign out
                </Button>
              </>
            ) : (
              <>
                <Button to="/register">Start planning</Button>
                <Button to="/login" variant="outline">
                  Sign in
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
