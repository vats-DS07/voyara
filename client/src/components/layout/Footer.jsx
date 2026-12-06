import { Link } from 'react-router-dom'
import { Mail, MapPin } from 'lucide-react'
import Logo from '../ui/Logo'
import { CATEGORIES } from '../../data/destinations'

const YEAR = new Date().getFullYear()

const COLUMNS = [
  {
    title: 'Explore',
    links: [
      { to: '/destinations', label: 'All destinations' },
      { to: '/packages', label: 'Travel packages' },
      ...CATEGORIES.slice(0, 3).map((c) => ({ to: `/destinations?category=${c.id}`, label: c.label })),
    ],
  },
  {
    title: 'Voyara',
    links: [
      { to: '/about', label: 'About us' },
      { to: '/contact', label: 'Contact' },
      { to: '/register?role=partner', label: 'Become a partner' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/login', label: 'Sign in' },
      { to: '/register', label: 'Create an account' },
      { to: '/forgot-password', label: 'Reset password' },
    ],
  },
]

export default function Footer() {
  return (
    <footer className="bg-charcoal text-ivory-200">
      <div className="container-page grid gap-12 pt-20 pb-12 lg:grid-cols-[1.3fr_2fr]">
        <div className="max-w-sm">
          <Logo tone="light" />
          <p className="mt-5 font-display text-xl leading-snug font-medium text-ivory-50">
            Plan beautifully. Travel freely.
          </p>
          <p className="mt-3 text-sm leading-6 text-ivory-300">
            Destinations, partner packages and day-wise itineraries, all in one place.
          </p>
          <div className="mt-6 space-y-2 text-sm">
            <p className="flex items-center gap-2">
              <Mail className="size-4 text-gold-500" aria-hidden /> hello@voyara.demo
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="size-4 text-gold-500" aria-hidden /> Bengaluru, India
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="mb-4 text-sm font-semibold text-ivory-50">{col.title}</h3>
              <ul className="space-y-3 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="text-ivory-300 transition-colors hover:text-gold-300">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-6 text-xs leading-5 text-ivory-300/80 md:flex-row md:items-center md:justify-between">
          <p>© {YEAR} Voyara. An academic MERN stack project.</p>
          <p>
            Packages, prices and partners shown are demo data. Voyara does not sell real airline or hotel reservations.
            Photography from Unsplash.
          </p>
        </div>
      </div>
    </footer>
  )
}
