import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { SavedProvider } from './context/SavedContext'
import { ConfirmProvider } from './context/ConfirmContext'
import PublicLayout from './components/layout/PublicLayout'
import RequireRole from './components/layout/RequireRole'
import { LoadingState } from './components/dashboard/kit'
import Home from './pages/public/Home'
import Destinations from './pages/public/Destinations'
import DestinationDetail from './pages/public/DestinationDetail'
import Packages from './pages/public/Packages'
import PackageDetail from './pages/public/PackageDetail'
import About from './pages/public/About'
import Contact from './pages/public/Contact'
import Login from './pages/public/Login'
import Register from './pages/public/Register'
import ForgotPassword from './pages/public/ForgotPassword'
import ResetPassword from './pages/public/ResetPassword'
import NotFound from './pages/public/NotFound'

// Dashboards are split into their own bundles so the public site loads fast.
const DashboardLayout = lazy(() => import('./components/layout/DashboardLayout'))
const Notifications = lazy(() => import('./pages/shared/Notifications'))
const Settings = lazy(() => import('./pages/shared/Settings'))
const BookingDetail = lazy(() => import('./pages/shared/BookingDetail'))

const TravellerOverview = lazy(() => import('./pages/traveller/Overview'))
const Trips = lazy(() => import('./pages/traveller/Trips'))
const TripForm = lazy(() => import('./pages/traveller/TripForm'))
const TripDetail = lazy(() => import('./pages/traveller/TripDetail'))
const Saved = lazy(() => import('./pages/traveller/Saved'))
const Bookings = lazy(() => import('./pages/traveller/Bookings'))
const Checkout = lazy(() => import('./pages/traveller/Checkout'))
const Payment = lazy(() => import('./pages/traveller/Payment'))
const Payments = lazy(() => import('./pages/traveller/Payments'))
const Reviews = lazy(() => import('./pages/traveller/Reviews'))
const Budget = lazy(() => import('./pages/traveller/Budget'))

const PartnerOverview = lazy(() => import('./pages/partner/Overview'))
const PartnerPackages = lazy(() => import('./pages/partner/Packages'))
const PackageForm = lazy(() => import('./pages/partner/PackageForm'))
const Availability = lazy(() => import('./pages/partner/Availability'))
const PartnerBookings = lazy(() => import('./pages/partner/Bookings'))
const PartnerReviews = lazy(() => import('./pages/partner/Reviews'))
const PartnerAnalytics = lazy(() => import('./pages/partner/Analytics'))

const AdminOverview = lazy(() => import('./pages/admin/Overview'))
const AdminUsers = lazy(() => import('./pages/admin/Users'))
const AdminDestinations = lazy(() => import('./pages/admin/Destinations'))
const DestinationForm = lazy(() => import('./pages/admin/DestinationForm'))
const AdminPackages = lazy(() => import('./pages/admin/Packages'))
const AdminBookings = lazy(() => import('./pages/admin/Bookings'))
const AdminReviews = lazy(() => import('./pages/admin/Reviews'))
const AdminReports = lazy(() => import('./pages/admin/Reports'))
const PlatformSettings = lazy(() => import('./pages/admin/PlatformSettings'))

const area = (role) => (
  <RequireRole roles={[role]}>
    <DashboardLayout />
  </RequireRole>
)

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SavedProvider>
            <ConfirmProvider>
              <Suspense fallback={<div className="grid min-h-dvh place-items-center"><LoadingState /></div>}>
                <Routes>
                  <Route element={<PublicLayout />}>
                    <Route index element={<Home />} />
                    <Route path="destinations" element={<Destinations />} />
                    <Route path="destinations/:slug" element={<DestinationDetail />} />
                    <Route path="packages" element={<Packages />} />
                    <Route path="packages/:slug" element={<PackageDetail />} />
                    <Route path="about" element={<About />} />
                    <Route path="contact" element={<Contact />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                  <Route path="login" element={<Login />} />
                  <Route path="register" element={<Register />} />
                  <Route path="forgot-password" element={<ForgotPassword />} />
                  <Route path="reset-password/:token" element={<ResetPassword />} />

                  <Route path="traveller" element={area('traveller')}>
                    <Route index element={<TravellerOverview />} />
                    <Route path="trips" element={<Trips />} />
                    <Route path="trips/new" element={<TripForm />} />
                    <Route path="trips/:id" element={<TripDetail />} />
                    <Route path="trips/:id/edit" element={<TripForm />} />
                    <Route path="saved" element={<Saved />} />
                    <Route path="bookings" element={<Bookings />} />
                    <Route path="bookings/:id" element={<BookingDetail />} />
                    <Route path="bookings/:id/pay" element={<Payment />} />
                    <Route path="checkout/:slug" element={<Checkout />} />
                    <Route path="payments" element={<Payments />} />
                    <Route path="reviews" element={<Reviews />} />
                    <Route path="budget" element={<Budget />} />
                    <Route path="notifications" element={<Notifications />} />
                    <Route path="settings" element={<Settings />} />
                    <Route path="*" element={<Navigate to="/traveller" replace />} />
                  </Route>

                  <Route path="partner" element={area('partner')}>
                    <Route index element={<PartnerOverview />} />
                    <Route path="packages" element={<PartnerPackages />} />
                    <Route path="packages/new" element={<PackageForm />} />
                    <Route path="packages/:id/edit" element={<PackageForm />} />
                    <Route path="availability" element={<Availability />} />
                    <Route path="bookings" element={<PartnerBookings />} />
                    <Route path="bookings/:id" element={<BookingDetail />} />
                    <Route path="reviews" element={<PartnerReviews />} />
                    <Route path="analytics" element={<PartnerAnalytics />} />
                    <Route path="notifications" element={<Notifications />} />
                    <Route path="settings" element={<Settings />} />
                    <Route path="*" element={<Navigate to="/partner" replace />} />
                  </Route>

                  <Route path="admin" element={area('admin')}>
                    <Route index element={<AdminOverview />} />
                    <Route path="users" element={<AdminUsers />} />
                    <Route path="destinations" element={<AdminDestinations />} />
                    <Route path="destinations/new" element={<DestinationForm />} />
                    <Route path="destinations/:id/edit" element={<DestinationForm />} />
                    <Route path="packages" element={<AdminPackages />} />
                    <Route path="bookings" element={<AdminBookings />} />
                    <Route path="bookings/:id" element={<BookingDetail />} />
                    <Route path="reviews" element={<AdminReviews />} />
                    <Route path="reports" element={<AdminReports />} />
                    <Route path="notifications" element={<Notifications />} />
                    <Route path="settings" element={<PlatformSettings />} />
                    <Route path="account" element={<Settings />} />
                    <Route path="*" element={<Navigate to="/admin" replace />} />
                  </Route>
                </Routes>
              </Suspense>
            </ConfirmProvider>
          </SavedProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
