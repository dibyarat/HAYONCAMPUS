import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { AuthShell } from '../components/AuthShell.tsx'
import { ApiError, api, getErrorMessage } from '../lib/api.ts'
import { getGateRouteForUser } from '../lib/auth.ts'
import { queryKeys } from '../lib/queryKeys.ts'

export function LoginPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const me = await api.login({ email: email.trim(), password })
      queryClient.setQueryData(queryKeys.me, me)
      navigate(getGateRouteForUser(me), { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError('Invalid email or password.')
      } else {
        setError(getErrorMessage(err, 'Invalid email or password.'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Welcome back to the student conversation."
      subtitle="Sign in with your private email. Your sessions use HttpOnly secure cookies and your email is never exposed publicly."
    >
      <h1 className="font-display text-2xl font-bold tracking-[-0.25px]">Log in to HayonCampus</h1>
      <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
        Enter your account credentials to continue.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded border px-3.5 py-2.5 text-sm font-medium"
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
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="hc-input"
            placeholder="you@example.com"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="text-sm font-semibold">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold hover:underline"
              style={{ color: 'var(--md-primary)' }}
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="hc-input pr-11"
              placeholder="Enter your password"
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

        <button type="submit" disabled={submitting} className="hc-btn-primary hc-shadow-sm mt-2 w-full py-2.5 text-sm font-bold tracking-tight">
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Logging in...
            </>
          ) : (
            <>
              Log in
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        New to HayonCampus?{' '}
        <Link to="/signup" className="font-semibold hover:underline" style={{ color: 'var(--md-primary)' }}>
          Create a student account
        </Link>
      </p>
    </AuthShell>
  )
}
