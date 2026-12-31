import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'

function LegalLayout({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--color-bg)' }}>
      <header className="hc-glass sticky top-0 z-20 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <BrandMark to="/" />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/home" className="hc-btn-ghost text-sm">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="hc-card rounded-2xl p-6 sm:p-10">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
            Last updated: {updated}
          </p>
          <div className="mt-6 space-y-5 text-sm leading-relaxed">{children}</div>
        </div>

        <nav className="mt-6 flex flex-wrap gap-4 text-xs" style={{ color: 'var(--color-muted)' }}>
          <Link to="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:underline">
            Terms of Service
          </Link>
          <Link to="/guidelines" className="hover:underline">
            Community Guidelines
          </Link>
        </nav>
      </main>
    </div>
  )
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" updated="2026">
      <p>
        HayonCampus is built around a simple promise: every member is a verified student, and every
        member’s real identity stays confidential.
      </p>

      <section className="space-y-2">
        <h2 className="text-base font-bold">1. Data minimisation & confidentiality</h2>
        <p>
          We collect only what is needed to run the service: your email address (kept strictly
          private for login, security, and password recovery), your chosen pseudonymous @handle,
          display name, bio, and the content you post. We do <strong>not</strong> collect your date
          of birth — we only ask you to confirm that you are 16 or older.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">2. Student verification via SheerID</h2>
        <p>
          Student eligibility is verified by SheerID. HayonCampus does <strong>not</strong> store
          your real name, university/college name, or verification documents — only your
          verification status (e.g., pending, verified, or rejected). Your college or university is
          never displayed anywhere on HayonCampus.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">3. Image metadata (EXIF/GPS)</h2>
        <p>
          Every uploaded image (posts, avatars, and banners) is re-encoded server-side so all EXIF,
          camera, and GPS location metadata is stripped automatically. Media files are only served
          to signed-in, verified students.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">4. Direct messages & moderation access</h2>
        <p>
          Direct messages are private between participants. Moderators do not browse private DMs; a
          specific message is surfaced to a moderator <strong>only</strong> if a participant
          explicitly reports it, and every such access is recorded in an immutable audit log.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">5. Account deletion</h2>
        <p>
          You can delete your account at any time in Settings. Account deletion permanently erases
          your personal information (including email, profile details, and sessions) and anonymises
          or removes your posts.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">6. Grievance Officer & contact</h2>
        <p>
          For privacy requests, data concerns, or legal notices, contact our Grievance Officer at{' '}
          <a
            href="mailto:grievance@hayoncampus.in"
            className="font-semibold underline"
            style={{ color: 'var(--color-link)' }}
          >
            grievance@hayoncampus.in
          </a>
          .
        </p>
      </section>
    </LegalLayout>
  )
}

export function TermsPage() {
  return (
    <LegalLayout title="Terms of Service" updated="2026">
      <p>
        By creating an account or using HayonCampus, you agree to these Terms of Service and our
        Community Guidelines.
      </p>

      <section className="space-y-2">
        <h2 className="text-base font-bold">1. Eligibility</h2>
        <p>
          You must be at least 16 years old and an actively enrolled student (verified through
          SheerID) to participate in the HayonCampus community. You may not share, sell, or
          transfer your verified account.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">2. Your content</h2>
        <p>
          You retain ownership of the posts and media you share. You grant HayonCampus a limited
          licence to host, display, and re-encode (for EXIF stripping and resizing) your content to
          operate the service.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">3. Enforcement & safety</h2>
        <p>
          We may remove content, suspend, or permanently ban accounts that violate our Community
          Guidelines or applicable law. Moderation actions are logged for accountability.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">4. Grievance redressal</h2>
        <p>
          If you believe a moderation decision was made in error or need to report a legal concern,
          contact our Grievance Officer at{' '}
          <a
            href="mailto:grievance@hayoncampus.in"
            className="font-semibold underline"
            style={{ color: 'var(--color-link)' }}
          >
            grievance@hayoncampus.in
          </a>
          .
        </p>
      </section>
    </LegalLayout>
  )
}

export function GuidelinesPage() {
  return (
    <LegalLayout title="Community Guidelines" updated="2026">
      <p>
        HayonCampus is a space for students worldwide to talk openly, ask for help, and share campus
        life. Pseudonymity works only when everyone protects the community.
      </p>

      <ul className="list-disc space-y-2 pl-5">
        <li>
          <strong>Protect privacy (no doxxing):</strong> Never attempt to uncover or share another
          student’s real name, college, contact details, or private photos without consent.
        </li>
        <li>
          <strong>No harassment or hate speech:</strong> Bullying, targeted intimidation, slurs, or
          attacks based on identity or protected traits are not tolerated.
        </li>
        <li>
          <strong>No violence, self-harm, or non-consensual sexual content:</strong> Threats,
          glorification of violence, self-harm encouragement, and explicit/non-consensual sexual
          content will result in immediate removal and account action.
        </li>
        <li>
          <strong>No spam or impersonation:</strong> Do not flood feeds, run commercial scams, or
          impersonate other students or staff.
        </li>
      </ul>

      <section className="space-y-2">
        <h2 className="text-base font-bold">Reporting & appeals</h2>
        <p>
          Use the in-app Report button on any post, profile, or direct message. For escalations or
          appeals, email our Grievance Officer at{' '}
          <a
            href="mailto:grievance@hayoncampus.in"
            className="font-semibold underline"
            style={{ color: 'var(--color-link)' }}
          >
            grievance@hayoncampus.in
          </a>
          .
        </p>
      </section>
    </LegalLayout>
  )
}
