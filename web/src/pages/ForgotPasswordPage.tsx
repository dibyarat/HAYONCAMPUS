import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'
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
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <BrandMark to="/" />
        <ThemeToggle />
      </div>

      <div className="hc-card w-full max-w-md rounded-2xl p-6 sm:p-8">
        <h1 className="text-2xl font-bold">Reset your password</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
          Enter the email linked to your account. If an account exists, we’ll send a reset code.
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

        {sent ? (
          <div className="mt-5 space-y-4">
            <div
              className="rounded-xl border p-3.5 text-sm"
              style={{
                borderColor: 'var(--color-success)',
                backgroundColor: 'var(--color-success-soft)',
              }}
            >
              If an account matches <strong>{email}</strong>, a 6-digit reset code has been sent.
            </div>
            <Link
              to={`/reset-password?email=${encodeURIComponent(email.trim())}`}
              className="hc-btn-primary w-full py-2.5 text-sm"
            >
              Enter reset code
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="forgot-email" className="mb-1 block text-sm font-medium">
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

            <button type="submit" disabled={submitting} className="hc-btn-primary w-full py-2.5 text-sm">
              {submitting ? 'Sending...' : 'Send reset code'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--color-link)' }}>
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  )
}
