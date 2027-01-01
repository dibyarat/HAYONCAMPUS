import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { AuthShell } from '../components/AuthShell.tsx'
import { OtpInput } from '../components/OtpInput.tsx'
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
  const [showPassword, setShowPassword] = useState(false)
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
    <AuthShell
      title="Choose a strong new password."
      subtitle="Updating your password immediately revokes all active sessions across other devices."
    >
      <h1 className="font-display text-2xl font-bold tracking-[-0.25px]">Set a new password</h1>
      <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
        Enter the 6-digit code from your email and your new password.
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

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="reset-email" className="mb-1.5 block text-sm font-semibold">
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
          <span className="mb-2 block text-sm font-semibold">6-digit reset code</span>
          <OtpInput value={code} onChange={setCode} disabled={submitting} idPrefix="reset-otp" />
        </div>

        <div>
          <label htmlFor="reset-password" className="mb-1.5 block text-sm font-semibold">
            New password
          </label>
          <div className="relative">
            <input
              id="reset-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={LIMITS.passwordMin}
              maxLength={LIMITS.passwordMax}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="hc-input pr-11"
              placeholder="At least 10 characters"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1.5 hc-hover"
              style={{ color: 'var(--text-muted)' }}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || code.length < 6}
          className="hc-btn-primary hc-shadow-sm mt-2 w-full py-2.5 text-sm font-bold tracking-tight"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Updating...
            </>
          ) : (
            'Reset password'
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--md-primary)' }}>
          Back to log in
        </Link>
      </p>
    </AuthShell>
  )
}
