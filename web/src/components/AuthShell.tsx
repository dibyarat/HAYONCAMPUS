import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { MotionConfig, motion } from 'framer-motion'
import { Check, Lock, ShieldCheck, UserCheck } from 'lucide-react'
import { BrandMark } from './BrandMark.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'

type AuthStep = 1 | 2 | 3

type AuthShellProps = {
  children: ReactNode
  step?: AuthStep
  title?: string
  subtitle?: string
}

const STEPS: Array<{ num: AuthStep; code: string; label: string }> = [
  { num: 1, code: '01', label: 'Create account' },
  { num: 2, code: '02', label: 'Verify email' },
  { num: 3, code: '03', label: 'SheerID check' },
]

export function AuthShell({ children, step, title, subtitle }: AuthShellProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col">
        {/* Top bar */}
        <header
          className="hc-glass sticky top-0 z-20 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="mx-auto flex max-w-[1280px] items-center justify-between px-5 py-3.5 sm:px-8 lg:px-12">
            <BrandMark to="/" />
            <div className="flex items-center gap-2.5">
              <ThemeToggle />
              <Link to="/" className="hc-btn-ghost px-3.5 py-1.5 text-sm">
                Back to home
              </Link>
            </div>
          </div>
        </header>

        {/* Main 2-column editorial auth layout */}
        <main className="mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-12">
          {/* Left editorial privacy rail (desktop) */}
          <div className="hidden space-y-6 lg:col-span-5 lg:block">
            <div
              className="font-mono-meta inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold"
              style={{
                backgroundColor: 'var(--md-tertiary-container)',
                color: 'var(--md-on-tertiary-container)',
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Verified students only · Worldwide
            </div>

            <div className="space-y-2.5">
              <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.5px]">
                {title || 'Confidential by architecture.'}
              </h2>
              <p className="text-[15px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {subtitle ||
                  'Every member proves active enrollment via SheerID, then participates strictly under a pseudonymous @handle.'}
              </p>
            </div>

            {/* Optional onboarding step progress */}
            {step && (
              <div className="hc-card rounded-[20px] p-5">
                <div
                  className="font-mono-meta mb-3.5 text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Onboarding progress · Step {step} of 3
                </div>
                <ol className="space-y-2.5">
                  {STEPS.map((s) => {
                    const done = s.num < step
                    const active = s.num === step
                    return (
                      <li key={s.code} className="flex items-center gap-3 text-sm">
                        <span
                          className="font-mono-meta flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                          style={
                            done
                              ? {
                                  backgroundColor: 'var(--md-tertiary-container)',
                                  color: 'var(--md-on-tertiary-container)',
                                }
                              : active
                                ? {
                                    backgroundColor: 'var(--md-primary)',
                                    color: 'var(--md-on-primary)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-nested)',
                                    color: 'var(--text-muted)',
                                  }
                          }
                        >
                          {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : s.code}
                        </span>
                        <span
                          className={active ? 'font-semibold' : ''}
                          style={{
                            color: active || done ? 'var(--text-primary)' : 'var(--text-muted)',
                          }}
                        >
                          {s.label}
                        </span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            )}

            {/* Privacy guarantees */}
            <div className="space-y-3 text-sm">
              <div className="hc-nested-tile flex items-start gap-3 p-3.5">
                <Lock
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--md-primary)' }}
                  aria-hidden="true"
                />
                <div>
                  <div className="font-semibold">AES-256-GCM encrypted email</div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    Your email is never exposed to other users or public API responses.
                  </p>
                </div>
              </div>
              <div className="hc-nested-tile flex items-start gap-3 p-3.5">
                <UserCheck
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--color-success)' }}
                  aria-hidden="true"
                />
                <div>
                  <div className="font-semibold">Zero university or name storage</div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    Only a verified boolean &amp; expiry are saved after SheerID confirmation.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right auth card */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
            className="mx-auto w-full max-w-md lg:col-span-7 lg:max-w-lg"
          >
            {/* Mobile compact step pill */}
            {step && (
              <div className="mb-4 flex items-center justify-center gap-2 lg:hidden">
                {STEPS.map((s) => {
                  const done = s.num < step
                  const active = s.num === step
                  return (
                    <span
                      key={s.code}
                      className="font-mono-meta rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={
                        done
                          ? {
                              backgroundColor: 'var(--md-tertiary-container)',
                              color: 'var(--md-on-tertiary-container)',
                            }
                          : active
                            ? {
                                backgroundColor: 'var(--md-primary)',
                                color: 'var(--md-on-primary)',
                              }
                            : {
                                backgroundColor: 'var(--bg-nested)',
                                color: 'var(--text-muted)',
                              }
                      }
                    >
                      {s.code} {s.label}
                    </span>
                  )
                })}
              </div>
            )}

            <div className="hc-card rounded-[24px] p-6 sm:p-8">{children}</div>
          </motion.div>
        </main>
      </div>
    </MotionConfig>
  )
}
