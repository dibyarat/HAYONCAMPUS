import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink, Lock, RefreshCw, ShieldCheck } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'
import type { VerificationStatus } from '../types.ts'

function statusCopy(status: VerificationStatus): { label: string; detail: string; color: string } {
  switch (status) {
    case 'pending':
      return {
        label: 'Verification pending',
        detail: 'SheerID is reviewing your student status. Click "Check again" in a moment.',
        color: 'var(--color-warning)',
      }
    case 'rejected':
      return {
        label: 'Verification not approved',
        detail: 'We could not confirm student eligibility. You can try starting verification again.',
        color: 'var(--color-danger)',
      }
    case 'error':
      return {
        label: 'Verification error',
        detail: 'Something went wrong with the verification provider. Please try again.',
        color: 'var(--color-danger)',
      }
    case 'success':
      return {
        label: 'Verified student',
        detail: 'Your student status is confirmed!',
        color: 'var(--color-success)',
      }
    default:
      return {
        label: 'Not verified yet',
        detail: 'Complete a quick one-time student check with SheerID to enter HayonCampus.',
        color: 'var(--color-muted)',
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
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex w-full max-w-lg items-center justify-between">
        <BrandMark to="/" />
        <ThemeToggle />
      </div>

      <div className="hc-card w-full max-w-lg rounded-2xl p-6 sm:p-8">
        <div
          className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--color-btn-primary-soft)', color: 'var(--color-btn-primary)' }}
        >
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </div>

        <h1 className="text-2xl font-bold">Verify your student status</h1>
        <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          HayonCampus is strictly for verified college and university students worldwide. We partner
          with <strong>SheerID</strong> to confirm enrollment.
        </p>

        <div
          className="mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs leading-relaxed"
          style={{
            borderColor: 'var(--color-border)',
            backgroundColor: 'var(--color-btn-primary-soft)',
          }}
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--color-btn-primary)' }} aria-hidden="true" />
          <span>
            <strong>Your college and real name stay confidential.</strong> HayonCampus only receives
            a pass/fail status from SheerID — never your documents, real name, or university.
          </span>
        </div>

        <div
          className="mt-4 rounded-xl border p-4"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--color-muted)' }}>
              Status
            </span>
            <span className="text-xs font-bold" style={{ color: info.color }}>
              {info.label}
            </span>
          </div>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--color-muted)' }}>
            {info.detail}
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={handleStart}
            disabled={starting}
            className="hc-btn-primary flex-1 py-2.5 text-sm"
          >
            {starting ? 'Redirecting...' : 'Verify with SheerID'}
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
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
            className="hover:underline"
            style={{ color: 'var(--color-muted)' }}
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  )
}
