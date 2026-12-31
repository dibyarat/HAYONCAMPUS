import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { getGateRouteForUser, isVerifiedAppUser, useMe } from '../lib/auth.ts'
import { AppShell } from './AppShell.tsx'

function FullPageLoader() {
  return (
    <div
      className="flex min-h-screen items-center justify-center"
      style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-muted)' }}
    >
      <Loader2 className="h-7 w-7 animate-spin" aria-label="Loading session" />
    </div>
  )
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { data: me, isLoading } = useMe()
  if (isLoading) return <FullPageLoader />
  if (me) return <Navigate to={getGateRouteForUser(me)} replace />
  return <>{children}</>
}

export function OnboardingRoute({
  step,
  children,
}: {
  step: 'email' | 'student' | 'verify-flow'
  children: ReactNode
}) {
  const { data: me, isLoading } = useMe()
  if (isLoading) return <FullPageLoader />
  if (!me) return <Navigate to="/login" replace />

  if (step === 'email') {
    if (me.emailVerified) return <Navigate to={getGateRouteForUser(me)} replace />
    return <>{children}</>
  }

  if (step === 'student') {
    if (!me.emailVerified) return <Navigate to="/verify-email" replace />
    if (isVerifiedAppUser(me)) return <Navigate to="/home" replace />
    return <>{children}</>
  }

  // verify-flow (/verify/mock and /verify/return)
  if (!me.emailVerified) return <Navigate to="/verify-email" replace />
  return <>{children}</>
}

export function VerifiedAppRoute({ children }: { children: ReactNode }) {
  const { data: me, isLoading } = useMe()
  const location = useLocation()
  if (isLoading) return <FullPageLoader />
  if (!me) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  if (!me.emailVerified) return <Navigate to="/verify-email" replace />
  if (!isVerifiedAppUser(me)) return <Navigate to="/verify-student" replace />
  return <AppShell>{children}</AppShell>
}

export function ModeratorRoute({ children }: { children: ReactNode }) {
  const { data: me, isLoading } = useMe()
  if (isLoading) return <FullPageLoader />
  if (!me) return <Navigate to="/login" replace />
  if (!isVerifiedAppUser(me)) return <Navigate to={getGateRouteForUser(me)} replace />
  if (me.role !== 'moderator' && me.role !== 'admin') return <Navigate to="/home" replace />
  return <AppShell>{children}</AppShell>
}
