import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Loader2, MailCheck } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { AuthShell } from '../components/AuthShell.tsx'
import { OtpInput } from '../components/OtpInput.tsx'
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
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setInterval(() => {
      setCooldown((c) => (c <= 1 ? 0 : c - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault()
    if (code.length < 6) return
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
    if (cooldown > 0) return
    setResending(true)
    try {
      await api.resendEmail()
      setCooldown(60)
      toast.success('A new 6-digit code has been sent.')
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
    <AuthShell
      step={2}
      title="Confirm your private email."
      subtitle="We verify your email once so you can recover your account safely. It is never displayed to any other student."
    >
      <div
        className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded border"
        style={{
          borderColor: 'var(--color-border)',
          backgroundColor: 'var(--color-btn-primary-soft)',
          color: 'var(--md-primary)',
        }}
      >
        <MailCheck className="h-5 w-5" aria-hidden="true" />
      </div>

      <h1 className="font-display text-2xl font-bold tracking-[-0.25px]">Check your inbox</h1>
      <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Enter the 6-digit verification code sent to{' '}
        <strong className="font-mono-meta" style={{ color: 'var(--text-primary)' }}>
          {me?.email}
        </strong>
        . You can paste the full code directly.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border px-3.5 py-2.5 text-sm font-medium"
          style={{
            borderColor: 'var(--color-danger)',
            backgroundColor: 'var(--color-danger-soft)',
            color: 'var(--md-on-error-container)',
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleVerify} className="mt-6 space-y-5">
        <div>
          <span className="mb-2 block text-sm font-semibold">6-digit code</span>
          <OtpInput value={code} onChange={setCode} disabled={submitting} idPrefix="verify-email" />
        </div>

        <button
          type="submit"
          disabled={submitting || code.length < 6}
          className="hc-btn-primary hc-shadow-sm w-full py-2.5 text-sm font-bold tracking-tight"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Verifying...
            </>
          ) : (
            <>
              Verify &amp; continue
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={handleResend}
          disabled={resending || cooldown > 0}
          className="font-mono-meta cursor-pointer font-bold hover:underline disabled:cursor-not-allowed disabled:opacity-50"
          style={{ color: 'var(--md-primary)' }}
        >
          {resending ? 'Sending...' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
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
