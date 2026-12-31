import { Link } from 'react-router-dom'
import { Globe, Lock, ShieldCheck, ArrowRight, ExternalLink, GraduationCap } from 'lucide-react'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'

const CURRENT_YEAR = new Date().getFullYear()
const CAMPASSIST_URL = 'https://www.campassist.me/'

export function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Bar */}
      <header
        className="hc-glass sticky top-0 z-20 border-b"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <BrandMark to="/" />
          <div className="flex items-center gap-2">
            <a
              href={CAMPASSIST_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hc-btn-ghost hidden px-3 py-1.5 text-sm font-medium sm:inline-flex"
              title="Open CampAssist campus tools"
            >
              <GraduationCap className="h-4 w-4" style={{ color: 'var(--accent-micro)' }} aria-hidden="true" />
              CampAssist
              <ExternalLink className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
            </a>
            <ThemeToggle />
            <Link to="/login" className="hc-btn-secondary px-4 py-1.5 text-sm">
              Log in
            </Link>
            <Link to="/signup" className="hc-btn-primary px-4 py-1.5 text-sm">
              Sign up
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-16 md:py-24">
        <div className="max-w-2xl space-y-6">
          <div
            className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-1 text-xs font-semibold"
            style={{
              borderColor: 'var(--color-border)',
              backgroundColor: 'var(--color-card)',
              color: 'var(--accent-micro)',
            }}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Verified students only · Worldwide
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl">
            A real conversation for students — without exposing who you are.
          </h1>

          <p className="text-lg leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            HayonCampus is a global social network exclusively for currently enrolled students.
            Everyone is verified via SheerID, yet your real name, email, and college are never
            shown anywhere. You appear only as your pseudonymous <strong style={{ color: 'var(--color-text)' }}>@handle</strong> and a Verified student badge.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to="/signup" className="hc-btn-primary px-6 py-3 text-base">
              Join HayonCampus
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/login" className="hc-btn-secondary px-6 py-3 text-base">
              Log in
            </Link>
            <a
              href={CAMPASSIST_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hc-btn-secondary px-5 py-3 text-base"
            >
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Switch to CampAssist
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Value pillars */}
        <div className="mt-16 grid gap-4 sm:grid-cols-3">
          <div className="hc-card rounded-2xl p-5">
            <ShieldCheck className="h-6 w-6" style={{ color: 'var(--accent-micro)' }} aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold">SheerID Verified</h2>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
              Every member verifies active student status before posting, replying, or messaging —
              keeping bots and outsiders out.
            </p>
          </div>

          <div className="hc-card rounded-2xl p-5">
            <Lock className="h-6 w-6" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold">Confidential Identity</h2>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
              Your real name, date of birth, and university are never stored or displayed. Image
              EXIF and GPS metadata are stripped on upload.
            </p>
          </div>

          <div className="hc-card rounded-2xl p-5">
            <Globe className="h-6 w-6" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold">All Colleges, All Countries</h2>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
              Connect across campuses worldwide by interests, courses, and ideas — never siloed by
              institution.
            </p>
          </div>
        </div>

        {/* CampAssist Service Banner */}
        <section className="hc-card mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-micro)' }}>
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              HayonCampus Service
            </div>
            <h2 className="text-lg font-bold">Looking for your campus timetable, attendance, or exam tools?</h2>
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              Switch to CampAssist anytime for timetables, attendance tracking, exam schedules, and campus utilities.
            </p>
          </div>
          <a
            href={CAMPASSIST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hc-btn-primary shrink-0 px-5 py-2.5 text-sm"
          >
            Open CampAssist
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t py-6" style={{ borderColor: 'var(--color-border)' }}>
        <div
          className="mx-auto flex max-w-5xl flex-col gap-3 px-4 text-xs sm:flex-row sm:items-center sm:justify-between"
          style={{ color: 'var(--color-muted)' }}
        >
          <div className="flex flex-wrap items-center gap-4">
            <span>© {CURRENT_YEAR} HayonCampus</span>
            <Link to="/privacy" className="hover:underline">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:underline">
              Terms of Service
            </Link>
            <Link to="/guidelines" className="hover:underline">
              Community Guidelines
            </Link>
          </div>
          <div className="flex items-center gap-4">
            <span>Ecosystem:</span>
            <a
              href="https://www.campassist.me/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
              style={{ color: 'var(--color-link)' }}
            >
              CampAssist
            </a>
            <a
              href="https://studyos-nu-three.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
              style={{ color: 'var(--color-link)' }}
            >
              StudyOS
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
