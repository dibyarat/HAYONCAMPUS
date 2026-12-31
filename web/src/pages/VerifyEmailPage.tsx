import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { getGateRouteForUser, useMe } from '../lib/auth.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'

export function VerifyEmailPage() {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()

  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const updated = await api.verifyEmail(code.trim())
      queryClient.setQueryData(queryKeys.me, updated)
      toast.success('Email verified!')
      navigate(getGateRouteForUser(updated), { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid or expired verification code.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleResend = async () => {
    setResending(true)
    try {
      await api.resendEmail()
      toast.success('A new 6-digit code has been sent to your email.')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not resend code.'))
    } finally {
      setResending(false)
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

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <BrandMark to="/" />
        <ThemeToggle />
      </div>

      <div className="hc-card w-full max-w-md rounded-2xl p-6 sm:p-8">
        <div
          className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--color-btn-primary-soft)', color: 'var(--color-btn-primary)' }}
        >
          <MailCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold">Verify your email</h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--color-muted)' }}>
          We sent a 6-digit verification code to{' '}
          <strong style={{ color: 'var(--color-text)' }}>{me?.email}</strong>.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border px-3.5 py-2.5 text-sm"
            style={{
              borderColor: 'var(--color-danger)',
              backgroundColor: 'var(--color-danger-soft)',
              color: 'var(--color-danger)',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleVerify} className="mt-5 space-y-4">
          <div>
            <label htmlFor="verify-email-code" className="mb-1 block text-sm font-medium">
              6-digit code
            </label>
            <input
              id="verify-email-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="hc-input text-center text-lg font-semibold tracking-[0.35em]"
              placeholder="000000"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || code.length < 6}
            className="hc-btn-primary w-full py-2.5 text-sm"
          >
            {submitting ? 'Verifying...' : 'Verify email'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="font-semibold hover:underline disabled:opacity-50"
            style={{ color: 'var(--color-link)' }}
          >
            {resending ? 'Sending...' : 'Resend code'}
          </button>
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
