import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, XCircle } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { AuthShell } from '../components/AuthShell.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { getGateRouteForUser } from '../lib/auth.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { LIMITS, type HandleAvailability } from '../types.ts'

const HANDLE_RE = /^[A-Za-z0-9_]{3,20}$/

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: 'var(--border-subtle)' }
  let score = 0
  if (pw.length >= 10) score += 1
  if (pw.length >= 14) score += 1
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1

  if (score <= 1) return { score: 1, label: 'Weak — use 10+ characters', color: 'var(--color-danger)' }
  if (score === 2) return { score: 2, label: 'Fair — add numbers or symbols', color: 'var(--color-warning)' }
  if (score === 3) return { score: 3, label: 'Good', color: 'var(--md-primary)' }
  return { score: 4, label: 'Strong', color: 'var(--color-success)' }
}

export function SignupPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
  const strength = getPasswordStrength(password)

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
    }, 320)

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
      setError('Please confirm you are 16+ and accept the Terms, Guidelines, and Privacy Policy.')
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
    <AuthShell
      step={1}
      title="Claim your pseudonymous @handle."
      subtitle="Pick any handle and display name. After verifying your email and student status via SheerID, you’ll enter the global feed."
    >
      <h1 className="font-display text-2xl font-bold tracking-[-0.25px]">Create your student account</h1>
      <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
        Your real name, college, and email are never shown to other students.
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

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="signup-email" className="mb-1.5 block text-sm font-semibold">
            Email{' '}
            <span className="font-mono-meta text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
              (private · encrypted)
            </span>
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="signup-handle" className="mb-1.5 block text-sm font-semibold">
              Handle
            </label>
            <div className="relative">
              <span
                className="font-mono-meta pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold"
                style={{ color: 'var(--md-primary)' }}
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
                className="hc-input font-mono-meta pl-9 pr-10 text-sm"
                placeholder="quiet_compiler"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                {checkingHandle ? (
                  <Loader2 className="h-4 w-4 animate-spin" style={{ color: 'var(--text-muted)' }} />
                ) : handleStatus?.available ? (
                  <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--color-success)' }} />
                ) : handleStatus && !handleStatus.available ? (
                  <XCircle className="h-4 w-4" style={{ color: 'var(--color-danger)' }} />
                ) : null}
              </span>
            </div>
            {handleStatus && (
              <p
                className="font-mono-meta mt-1 text-[11px] font-bold"
                style={{
                  color: handleStatus.available ? 'var(--color-success)' : 'var(--color-danger)',
                }}
              >
                {handleStatus.available
                  ? `@${handle.trim()} is available`
                  : handleStatus.reason || 'Handle unavailable'}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="signup-display-name" className="mb-1.5 block text-sm font-semibold">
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
        </div>

        <div>
          <label htmlFor="signup-password" className="mb-1.5 block text-sm font-semibold">
            Password
          </label>
          <div className="relative">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={LIMITS.passwordMin}
              maxLength={LIMITS.passwordMax}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
          {password.length > 0 && (
            <div className="mt-2 space-y-1">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((seg) => (
                  <div
                    key={seg}
                    className="h-1 rounded-full transition-colors"
                    style={{
                      backgroundColor:
                        seg <= strength.score ? strength.color : 'var(--border-subtle)',
                    }}
                  />
                ))}
              </div>
              <p className="font-mono-meta text-[11px]" style={{ color: strength.color }}>
                {strength.label}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-2.5 pt-1 text-sm">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={ageConfirmed}
              onChange={(e) => setAgeConfirmed(e.target.checked)}
              required
              className="mt-1 accent-[var(--md-primary)]"
            />
            <span>I confirm that I am 16 years of age or older.</span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              required
              className="mt-1 accent-[var(--md-primary)]"
            />
            <span>
              I accept the{' '}
              <Link to="/terms" className="font-medium underline" style={{ color: 'var(--md-primary)' }}>
                Terms of Service
              </Link>
              ,{' '}
              <Link to="/guidelines" className="font-medium underline" style={{ color: 'var(--md-primary)' }}>
                Community Guidelines
              </Link>
              , and{' '}
              <Link to="/privacy" className="font-medium underline" style={{ color: 'var(--md-primary)' }}>
                Privacy Policy
              </Link>
              .
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting || checkingHandle || (handleStatus !== null && !handleStatus.available)}
          className="hc-btn-primary hc-shadow-sm mt-2 w-full py-2.5 text-sm font-bold tracking-tight"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Creating account...
            </>
          ) : (
            <>
              Continue to email verification
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Already have an account?{' '}
        <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--md-primary)' }}>
          Log in
        </Link>
      </p>
    </AuthShell>
  )
}
