import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Loader2, Lock, XCircle } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { getGateRouteForUser } from '../lib/auth.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { LIMITS, type HandleAvailability } from '../types.ts'

const HANDLE_RE = /^[A-Za-z0-9_]{3,20}$/

export function SignupPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [handle, setHandle] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [ageConfirmed, setAgeConfirmed] = useState(false)
  const [acceptTerms, setAcceptTerms] = useState(false)

  const [remoteHandleStatus, setRemoteHandleStatus] = useState<{
    handle: string
    result: HandleAvailability
  } | null>(null)
  const [checkingHandle, setCheckingHandle] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const cleanedHandle = handle.trim()
  const isValidHandleFormat = HANDLE_RE.test(cleanedHandle)

  useEffect(() => {
    if (!cleanedHandle || !isValidHandleFormat) {
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setCheckingHandle(true)
      try {
        const res = await api.checkHandleAvailable(cleanedHandle, controller.signal)
        setRemoteHandleStatus({ handle: cleanedHandle, result: res })
      } catch {
        if (!controller.signal.aborted) {
          setRemoteHandleStatus(null)
        }
      } finally {
        if (!controller.signal.aborted) {
          setCheckingHandle(false)
        }
      }
    }, 350)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
      setCheckingHandle(false)
    }
  }, [cleanedHandle, isValidHandleFormat])

  const handleStatus: HandleAvailability | null = !cleanedHandle
    ? null
    : !isValidHandleFormat
      ? { available: false, reason: 'Use 3–20 letters, numbers, or underscores.' }
      : remoteHandleStatus?.handle === cleanedHandle
        ? remoteHandleStatus.result
        : null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!ageConfirmed || !acceptTerms) {
      setError('Please confirm your age (16+) and accept the Terms and Community Guidelines.')
      return
    }
    if (password.length < LIMITS.passwordMin || password.length > LIMITS.passwordMax) {
      setError(`Password must be between ${LIMITS.passwordMin} and ${LIMITS.passwordMax} characters.`)
      return
    }

    setSubmitting(true)
    try {
      const me = await api.signup({
        email: email.trim(),
        password,
        handle: handle.trim(),
        displayName: displayName.trim(),
        ageConfirmed: true,
        acceptTerms: true,
      })
      queryClient.setQueryData(queryKeys.me, me)
      navigate(getGateRouteForUser(me), { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create account.'))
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
        <h1 className="text-2xl font-bold">Create your student account</h1>
        <div
          className="mt-3 flex items-start gap-2.5 rounded-xl border p-3 text-xs leading-relaxed"
          style={{
            borderColor: 'var(--color-border)',
            backgroundColor: 'var(--color-btn-primary-soft)',
          }}
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--color-btn-primary)' }} aria-hidden="true" />
          <span>
            <strong>Privacy first:</strong> Your email, real name, and college are never shown to
            other users. Pick any pseudonymous @handle and display name.
          </span>
        </div>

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
            <label htmlFor="signup-email" className="mb-1 block text-sm font-medium">
              Email <span className="text-xs font-normal" style={{ color: 'var(--color-muted)' }}>(private)</span>
            </label>
            <input
              id="signup-email"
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
            <label htmlFor="signup-handle" className="mb-1 block text-sm font-medium">
              Handle
            </label>
            <div className="relative">
              <span
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm"
                style={{ color: 'var(--color-muted)' }}
              >
                @
              </span>
              <input
                id="signup-handle"
                type="text"
                autoComplete="username"
                required
                minLength={LIMITS.handleMin}
                maxLength={LIMITS.handleMax}
                value={handle}
                onChange={(e) => setHandle(e.target.value.replace(/[^A-Za-z0-9_]/g, ''))}
                className="hc-input pl-8 pr-9"
                placeholder="campus_owl"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                {checkingHandle ? (
                  <Loader2 className="h-4 w-4 animate-spin" style={{ color: 'var(--color-muted)' }} />
                ) : handleStatus?.available ? (
                  <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--color-success)' }} />
                ) : handleStatus && !handleStatus.available ? (
                  <XCircle className="h-4 w-4" style={{ color: 'var(--color-danger)' }} />
                ) : null}
              </span>
            </div>
            {handleStatus && (
              <p
                className="mt-1 text-xs"
                style={{
                  color: handleStatus.available ? 'var(--color-success)' : 'var(--color-danger)',
                }}
              >
                {handleStatus.available
                  ? `@${handle.trim()} is available`
                  : handleStatus.reason || 'That handle is not available.'}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="signup-display-name" className="mb-1 block text-sm font-medium">
              Display name
            </label>
            <input
              id="signup-display-name"
              type="text"
              required
              maxLength={LIMITS.displayNameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="hc-input"
              placeholder="Pseudonym or nickname"
            />
          </div>

          <div>
            <label htmlFor="signup-password" className="mb-1 block text-sm font-medium">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={LIMITS.passwordMin}
              maxLength={LIMITS.passwordMax}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="hc-input"
              placeholder="At least 10 characters"
            />
          </div>

          <div className="space-y-2.5 pt-1 text-sm">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                required
                className="mt-1 accent-[var(--color-btn-primary)]"
              />
              <span>I confirm that I am 16 years of age or older.</span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                required
                className="mt-1 accent-[var(--color-btn-primary)]"
              />
              <span>
                I accept the{' '}
                <Link to="/terms" className="underline" style={{ color: 'var(--color-link)' }}>
                  Terms of Service
                </Link>
                ,{' '}
                <Link to="/guidelines" className="underline" style={{ color: 'var(--color-link)' }}>
                  Community Guidelines
                </Link>
                , and{' '}
                <Link to="/privacy" className="underline" style={{ color: 'var(--color-link)' }}>
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting || checkingHandle || (handleStatus !== null && !handleStatus.available)}
            className="hc-btn-primary w-full py-2.5 text-sm"
          >
            {submitting ? 'Creating account...' : 'Sign up'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--color-link)' }}>
            Log in
          </Link>
        </p>
      </div>
    </div>
  )
}
