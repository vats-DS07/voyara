import { Navigate, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth, ROLE_HOME, ROLE_LABEL } from '../../context/AuthContext'
import Button from '../ui/Button'

/**
 * Frontend route guard. It only hides screens — your backend must still
 * check the JWT and role on every protected API route.
 */
export default function RequireRole({ roles, children }) {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }
  if (!roles.includes(user.role)) {
    return (
      <div className="grid min-h-dvh place-items-center bg-ivory-50 px-6">
        <div className="max-w-md text-center">
          <ShieldAlert className="mx-auto size-10 text-gold-600" aria-hidden />
          <h1 className="mt-4 text-3xl font-semibold">This area is not for your account</h1>
          <p className="text-body mt-3">
            You are signed in as a {ROLE_LABEL[user.role].toLowerCase()}. This page belongs to {roles.map((r) => ROLE_LABEL[r].toLowerCase()).join(' or ')} accounts.
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <Button to={ROLE_HOME[user.role]}>Go to my dashboard</Button>
            <Button to="/" variant="outline">
              Voyara home
            </Button>
          </div>
        </div>
      </div>
    )
  }
  return children
}
