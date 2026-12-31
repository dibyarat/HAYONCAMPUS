import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { useToast } from '../lib/toastContext.ts'
import { LIMITS } from '../types.ts'

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [email, setEmail] = useState(params.get('email') ?? '')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (newPassword.length < LIMITS.passwordMin || newPassword.length > LIMITS.passwordMax) {
      setError(`Password must be ${LIMITS.passwordMin}–${LIMITS.passwordMax} characters.`)
      return
    }
    setSubmitting(true)
    try {
      await api.resetPassword({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      })
      toast.success('Password updated. Please log in with your new password.')
      navigate('/login', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Could not reset password. Check your code and try again.'))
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
        <h1 className="text-2xl font-bold">Set a new password</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
          Resetting your password signs you out of all other sessions.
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="reset-email" className="mb-1 block text-sm font-medium">
              Email
            </label>
            <input
              id="reset-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="hc-input"
            />
          </div>

          <div>
            <label htmlFor="reset-code" className="mb-1 block text-sm font-medium">
              Reset code
            </label>
            <input
              id="reset-code"
              type="text"
              inputMode="numeric"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="hc-input tracking-widest"
              placeholder="6-digit code"
            />
          </div>

          <div>
            <label htmlFor="reset-password" className="mb-1 block text-sm font-medium">
              New password
            </label>
            <input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={LIMITS.passwordMin}
              maxLength={LIMITS.passwordMax}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="hc-input"
              placeholder="At least 10 characters"
            />
          </div>

          <button type="submit" disabled={submitting} className="hc-btn-primary w-full py-2.5 text-sm">
            {submitting ? 'Updating...' : 'Reset password'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--color-link)' }}>
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  )
}
