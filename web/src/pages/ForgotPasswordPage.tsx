import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, KeyRound, Loader2 } from 'lucide-react'
import { AuthShell } from '../components/AuthShell.tsx'
import { api, getErrorMessage } from '../lib/api.ts'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await api.forgotPassword(email.trim())
      setSent(true)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not process request.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Recover your account safely."
      subtitle="We’ll send a one-time 6-digit reset code to your encrypted email without revealing whether an account exists."
    >
      <div
        className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded border"
        style={{
          borderColor: 'var(--color-border)',
          backgroundColor: 'var(--color-btn-primary-soft)',
          color: 'var(--md-primary)',
        }}
      >
        <KeyRound className="h-5 w-5" aria-hidden="true" />
      </div>

      <h1 className="font-display text-2xl font-bold tracking-[-0.25px]">Reset your password</h1>
      <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
        Enter the email linked to your account to receive a 6-digit reset code.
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

      {sent ? (
        <div className="mt-6 space-y-4">
          <div
            className="rounded-xl p-4 text-sm"
            style={{
              backgroundColor: 'var(--md-tertiary-container)',
              color: 'var(--md-on-tertiary-container)',
            }}
          >
            If an account matches <strong className="font-mono-meta">{email}</strong>, a 6-digit
            reset code has been sent.
          </div>
          <Link
            to={`/reset-password?email=${encodeURIComponent(email.trim())}`}
            className="hc-btn-primary hc-shadow-sm w-full py-2.5 text-sm font-bold tracking-tight"
          >
            Enter reset code
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-semibold">
              Email
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="hc-input"
              placeholder="you@example.com"
            />
          </div>

          <button type="submit" disabled={submitting} className="hc-btn-primary hc-shadow-sm w-full py-2.5 text-sm font-bold tracking-tight">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Sending...
              </>
            ) : (
              'Send reset code'
            )}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--md-primary)' }}>
          Back to log in
        </Link>
      </p>
    </AuthShell>
  )
}
