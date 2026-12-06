import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import useResource from '../../hooks/useResource'
import { getPublicSettings } from '../../services/adminService'

export default function PublicLayout() {
  const { pathname } = useLocation()
  const settings = useResource(() => getPublicSettings(), [])

  // Start each page at the top.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-[60] rounded-md bg-navy-900 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Navbar />
      {settings.data?.maintenanceMode && (
        <div role="status" className="fixed inset-x-0 top-[72px] z-40 bg-warning-50 px-4 py-2 text-center text-sm font-medium text-warning-500">
          New bookings are paused by Voyara for maintenance. You can still browse and plan trips.
        </div>
      )}
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
