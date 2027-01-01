import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink, Loader2, RefreshCw, ShieldCheck } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AuthShell } from '../components/AuthShell.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'
import type { VerificationStatus } from '../types.ts'

function statusCopy(status: VerificationStatus): { label: string; detail: string; bg: string; fg: string } {
  switch (status) {
    case 'pending':
      return {
        label: 'Pending review',
        detail: 'SheerID is confirming your student status. Click "Check again" in a moment.',
        bg: 'var(--color-warning-soft)',
        fg: 'var(--color-warning)',
      }
    case 'rejected':
      return {
        label: 'Not approved',
        detail: 'We could not confirm active student eligibility. You can retry verification below.',
        bg: 'var(--md-secondary-container)',
        fg: 'var(--md-on-secondary-container)',
      }
    case 'error':
      return {
        label: 'Provider error',
        detail: 'Something went wrong with the verification provider. Please try again.',
        bg: 'var(--color-danger-soft)',
        fg: 'var(--md-on-error-container)',
      }
    case 'success':
      return {
        label: 'Verified student',
        detail: 'Your active student status is confirmed!',
        bg: 'var(--md-tertiary-container)',
        fg: 'var(--md-on-tertiary-container)',
      }
    default:
      return {
        label: 'Ready to verify',
        detail: 'Complete a one-time SheerID enrollment check to unlock posting, replies, and DMs.',
        bg: 'var(--bg-nested)',
        fg: 'var(--text-muted)',
      }
  }
}

export function VerifyStudentPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()

  const [starting, setStarting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const { data: verification, refetch } = useQuery({
    queryKey: queryKeys.verification,
    queryFn: api.getVerification,
  })

  const handleStart = async () => {
    setStarting(true)
    try {
      const { redirectUrl } = await api.startVerification()
      window.location.assign(redirectUrl)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not start student verification.'))
      setStarting(false)
    }
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      const next = await api.refreshVerification()
      queryClient.setQueryData(queryKeys.verification, next)
      const me = await api.getMe()
      queryClient.setQueryData(queryKeys.me, me)
      if (me.studentVerified || next.status === 'success') {
        toast.success('Student status verified! Welcome to HayonCampus.')
        navigate('/home', { replace: true })
      } else {
        toast.info(`Current status: ${next.status}`)
        void refetch()
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not refresh verification status.'))
    } finally {
      setRefreshing(false)
    }
  }

  const handleLogout = async () => {
    try {
      await api.logout()
    } finally {
      queryClient.setQueryData(queryKeys.me, null)
      navigate('/login', { replace: true })
    }
  }

  const status = verification?.status ?? 'none'
  const info = statusCopy(status)

  return (
    <AuthShell
      step={3}
      title="One-time SheerID student check."
      subtitle="SheerID confirms active college enrollment across all countries. HayonCampus receives only a pass/fail result — never your documents or school."
    >
      <div
        className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded border border-[#111019]/15"
        style={{
          backgroundColor: 'var(--md-tertiary-container)',
          color: 'var(--md-on-tertiary-container)',
        }}
      >
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
      </div>

      <h1 className="font-display text-2xl font-bold tracking-[-0.25px]">Verify your student status</h1>
      <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Finish this quick check to unlock the global feed, replies, and direct messages.
      </p>

      <div className="hc-nested-tile mt-5 p-4">
        <div className="flex items-center justify-between gap-2">
          <span
            className="font-mono-meta text-[11px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Verification status
          </span>
          <span
            className="font-mono-meta rounded-full px-2.5 py-0.5 text-[11px] font-bold"
            style={{ backgroundColor: info.bg, color: info.fg }}
          >
            {info.label}
          </span>
        </div>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          {info.detail}
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={handleStart}
          disabled={starting}
          className="hc-btn-primary hc-shadow-sm flex-1 py-2.5 text-sm font-bold tracking-tight"
        >
          {starting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Redirecting...
            </>
          ) : (
            <>
              Verify with SheerID
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="hc-btn-secondary py-2.5 text-sm"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          Check again
        </button>
      </div>

      <div className="mt-6 text-right text-xs">
        <button
          type="button"
          onClick={handleLogout}
          className="cursor-pointer hover:underline"
          style={{ color: 'var(--text-muted)' }}
        >
          Log out
        </button>
      </div>
    </AuthShell>
  )
}
