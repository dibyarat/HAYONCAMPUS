import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, FlaskConical, XCircle } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'

export function VerifyMockPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()

  const trackingId = params.get('trackingId') ?? ''
  const [submitting, setSubmitting] = useState<'success' | 'rejected' | null>(null)

  const handleComplete = async (outcome: 'success' | 'rejected') => {
    if (!trackingId) {
      toast.error('Missing trackingId parameter.')
      return
    }
    setSubmitting(outcome)
    try {
      const res = await api.completeMockVerification(trackingId, outcome)
      queryClient.setQueryData(queryKeys.verification, res)
      navigate('/verify/return', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Mock verification failed.'))
      setSubmitting(null)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <BrandMark to="/" />
        <ThemeToggle />
      </div>

      <div className="hc-card w-full max-w-md rounded-2xl p-6 sm:p-8">
        <div
          className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--color-warning-soft)', color: 'var(--color-warning)' }}
        >
          <FlaskConical className="h-5 w-5" aria-hidden="true" />
        </div>

        <h1 className="text-xl font-bold">SheerID Verification (Mock Mode)</h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--color-muted)' }}>
          Simulate the SheerID student verification callback for development and testing.
        </p>

        <div
          className="mt-4 rounded-xl border p-3 font-mono text-xs break-all"
          style={{ borderColor: 'var(--color-border)', color: 'var(--color-muted)' }}
        >
          trackingId: {trackingId || '(missing)'}
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            disabled={submitting !== null || !trackingId}
            onClick={() => handleComplete('success')}
            className="hc-btn-primary flex-1 py-2.5 text-sm"
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting === 'success' ? 'Approving...' : 'Approve'}
          </button>
          <button
            type="button"
            disabled={submitting !== null || !trackingId}
            onClick={() => handleComplete('rejected')}
            className="hc-btn-danger flex-1 py-2.5 text-sm"
          >
            <XCircle className="h-4 w-4" />
            {submitting === 'rejected' ? 'Rejecting...' : 'Reject'}
          </button>
        </div>
      </div>
    </div>
  )
}
