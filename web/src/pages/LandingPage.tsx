import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Eye,
  EyeOff,
  ExternalLink,
  Globe,
  GraduationCap,
  Heart,
  Lock,
  MessageCircle,
  Repeat2,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'

const CURRENT_YEAR = new Date().getFullYear()
const CAMPASSIST_URL = 'https://www.campassist.me/'
const STUDYOS_URL = 'https://studyos-nu-three.vercel.app/'

const TOPIC_PILLS = [
  '#CSTheory',
  '#Internships',
  '#ExamRants',
  '#GradSchool',
  '#Research',
  '#FinalsWeek',
  '#OpenSource',
  '#CampusLife',
  '#StudyAbroad',
  '#Hackathons',
]

const NEVER_STORED = [
  'Legal or real name',
  'Date of birth',
  'College or university name',
  'Email address (hidden from all users)',
  'Photo EXIF, camera, or GPS metadata',
]

const ALWAYS_VISIBLE = [
  'Pseudonymous @handle',
  'Chosen display name & short bio',
  'Verified Student badge',
  'Public posts, replies & reposts',
  'Follower & following counts',
]

export function LandingPage() {
  const [inspectShield, setInspectShield] = useState(false)
  const [identityTab, setIdentityTab] = useState<'sheerid' | 'public'>('public')

  return (
    <div className="hc-landing-backdrop flex min-h-screen flex-col">
      {/* Subtle architectural dot grid & ambient hero glow */}
      <div className="hc-landing-grid" aria-hidden="true" />
      <div className="hc-landing-glow" aria-hidden="true" />

      {/* 1. Minimal Sticky Navbar */}
      <header
        className="hc-glass sticky top-0 z-30 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-5">
            <BrandMark to="/" />
            <nav aria-label="Landing" className="hidden items-center gap-1 md:flex">
              <a
                href="#how-it-works"
                className="hc-btn-ghost px-3 py-1.5 text-sm font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                How it works
              </a>
              <a
                href="#privacy-breakdown"
                className="hc-btn-ghost px-3 py-1.5 text-sm font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Privacy
              </a>
              <a
                href={CAMPASSIST_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hc-btn-ghost px-3 py-1.5 text-sm font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                <GraduationCap
                  className="h-4 w-4"
                  style={{ color: 'var(--accent-micro)' }}
                  aria-hidden="true"
                />
                CampAssist
                <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/login" className="hc-btn-secondary px-3.5 py-1.5 text-sm">
              Log in
            </Link>
            <Link to="/signup" className="hc-btn-primary px-4 py-1.5 text-sm">
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">
        {/* 2. Split Hero with Live Preview Artifact */}
        <section className="grid items-center gap-12 py-16 md:py-24 lg:grid-cols-12 lg:gap-10">
          {/* Left Copy */}
          <div className="hc-fade-up space-y-6 lg:col-span-6">
            <div
              className="font-mono-meta inline-flex items-center gap-2 rounded-lg border px-3 py-1 text-xs font-medium"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--accent-micro)',
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: 'var(--accent-micro)' }}
                aria-hidden="true"
              />
              Verified students only · Worldwide
            </div>

            <h1 className="text-4xl font-extrabold leading-[1.06] tracking-[-0.035em] sm:text-5xl lg:text-[3.25rem]">
              A real conversation for students — without exposing who you are.
            </h1>

            <p
              className="max-w-xl text-base leading-relaxed sm:text-lg"
              style={{ color: 'var(--text-muted)' }}
            >
              Every member verifies active enrollment through SheerID, then chooses a pseudonymous{' '}
              <span
                className="font-mono-meta rounded px-1.5 py-0.5 text-[0.9em]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--accent-text)',
                }}
              >
                @handle
              </span>
              . Your name, email, and university stay strictly off the record.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/signup" className="hc-btn-primary px-6 py-3 text-sm sm:text-base">
                Join HayonCampus
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#how-it-works"
                className="hc-btn-ghost border px-5 py-3 text-sm font-semibold sm:text-base"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                See how it works
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs">
              <span className="font-mono-meta" style={{ color: 'var(--text-muted)' }}>
                Need campus timetables or attendance?
              </span>
              <a
                href={CAMPASSIST_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold hover:underline"
                style={{ color: 'var(--accent-text)' }}
              >
                Switch to CampAssist
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right Live Preview Artifact */}
          <div className="hc-fade-up-delay-1 lg:col-span-6">
            <div className="hc-bento rounded-2xl p-5 sm:p-6">
              {/* Top Privacy Shield Interactive Bar */}
              <div
                className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div
                  className="font-mono-meta inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-[11px] font-medium"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--accent-micro)',
                  }}
                >
                  <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Name: Hidden · College: Hidden · EXIF: Stripped</span>
                </div>

                <button
                  type="button"
                  onClick={() => setInspectShield((v) => !v)}
                  className="font-mono-meta inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors hc-hover"
                  style={{
                    borderColor: inspectShield ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    color: inspectShield ? 'var(--accent-text)' : 'var(--text-muted)',
                  }}
                  aria-pressed={inspectShield}
                >
                  {inspectShield ? (
                    <>
                      <EyeOff className="h-3 w-3" aria-hidden="true" />
                      Hide trace
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      Inspect
                    </>
                  )}
                </button>
              </div>

              {/* Optional X-ray Privacy Inspection Drawer */}
              {inspectShield && (
                <div
                  className="font-mono-meta mb-4 grid grid-cols-2 gap-2 rounded-xl border p-3 text-[11px]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <div>
                    <div className="mb-1 opacity-70">PUBLIC PAYLOAD</div>
                    <div style={{ color: 'var(--accent-micro)' }}>handle: &quot;@quiet_compiler&quot;</div>
                    <div style={{ color: 'var(--accent-micro)' }}>verified: true</div>
                  </div>
                  <div>
                    <div className="mb-1 opacity-70">REDACTED AT SOURCE</div>
                    <div style={{ color: 'var(--text-muted)' }}>legalName: [not stored]</div>
                    <div style={{ color: 'var(--text-muted)' }}>university: [not stored]</div>
                  </div>
                </div>
              )}

              {/* Mocked Post Card */}
              <div className="flex gap-3">
                <div
                  className="font-mono-meta flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                  aria-hidden="true"
                >
                  QC
                </div>
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-semibold">Quiet Compiler</span>
                    <BadgeCheck
                      className="h-4 w-4 shrink-0"
                      style={{ color: 'var(--accent-micro)' }}
                      aria-label="Verified student"
                    />
                    <span
                      className="font-mono-meta text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      @quiet_compiler · 4m
                    </span>
                  </div>

                  <p className="text-[15px] leading-relaxed">
                    Anyone else bombing their OS midterm and still somehow landing a systems
                    internship? Asking for my sanity.{' '}
                    <span style={{ color: 'var(--accent-text)' }}>#Internships</span>{' '}
                    <span style={{ color: 'var(--accent-text)' }}>#CSTheory</span>
                  </p>

                  {/* Action Bar */}
                  <div
                    className="font-mono-meta flex items-center gap-6 pt-1 text-xs"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      24
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
                      11
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                      148
                    </span>
                  </div>
                </div>
              </div>

              {/* Sample Thread Replies */}
              <div
                className="mt-4 space-y-3 border-t pt-4"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex gap-3">
                  <div
                    className="font-mono-meta flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-[10px] font-semibold"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--accent-text)',
                    }}
                    aria-hidden="true"
                  >
                    MC
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-meta text-xs font-medium">@midnight_calc</span>
                      <BadgeCheck
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--accent-micro)' }}
                        aria-hidden="true"
                      />
                      <span className="font-mono-meta text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        · 2m
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm" style={{ color: 'var(--text-muted)' }}>
                      Failed page tables twice. Starting backend engineering next month. You’re fine.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div
                    className="font-mono-meta flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-[10px] font-semibold"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--accent-text)',
                    }}
                    aria-hidden="true"
                  >
                    LC
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-meta text-xs font-medium">@lab_coffee</span>
                      <BadgeCheck
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--accent-micro)' }}
                        aria-hidden="true"
                      />
                      <span className="font-mono-meta text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        · 1m
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm" style={{ color: 'var(--text-muted)' }}>
                      Dropped a study guide in #CSTheory if anyone wants semaphore practice notes.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Asymmetric Bento Grid */}
        <section id="how-it-works" className="hc-fade-up-delay-2 scroll-mt-20 py-14 md:py-20">
          <div className="mb-8 max-w-xl space-y-2">
            <div
              className="font-mono-meta text-xs font-medium uppercase tracking-wider"
              style={{ color: 'var(--accent-text)' }}
            >
              Architecture of Trust
            </div>
            <h2 className="text-2xl font-bold tracking-[-0.025em] sm:text-3xl">
              Verified entry. Zero identity footprint.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-12">
            {/* Large Feature Card (full width top row): SheerID Verified + 3-step micro-flow */}
            <div className="hc-bento rounded-2xl p-6 sm:p-7 md:col-span-12">
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-md space-y-2">
                  <div className="inline-flex items-center gap-2">
                    <ShieldCheck
                      className="h-5 w-5"
                      style={{ color: 'var(--accent-micro)' }}
                      aria-hidden="true"
                    />
                    <h3 className="text-lg font-bold">SheerID Verified</h3>
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Every member proves active college or university enrollment before posting or
                    messaging — keeping bots, recruiters, and outsiders out.
                  </p>
                </div>

                {/* 3-step micro-flow */}
                <div className="grid flex-1 gap-3 sm:grid-cols-3">
                  <div
                    className="rounded-xl border p-4"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="font-mono-meta text-[11px] font-semibold"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        STEP 01
                      </span>
                      <UserCheck className="h-4 w-4" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                    </div>
                    <div className="mt-2 text-sm font-semibold">Verify status</div>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      Confirm active student status on SheerID’s hosted flow.
                    </p>
                  </div>

                  <div
                    className="rounded-xl border p-4"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="font-mono-meta text-[11px] font-semibold"
                        style={{ color: 'var(--accent-micro)' }}
                      >
                        STEP 02
                      </span>
                      <Trash2 className="h-4 w-4" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                    </div>
                    <div className="mt-2 text-sm font-semibold">Details discarded</div>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      Only a verified boolean &amp; expiry are saved. Zero student PII kept.
                    </p>
                  </div>

                  <div
                    className="rounded-xl border p-4"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="font-mono-meta text-[11px] font-semibold"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        STEP 03
                      </span>
                      <BadgeCheck className="h-4 w-4" style={{ color: 'var(--accent-micro)' }} aria-hidden="true" />
                    </div>
                    <div className="mt-2 text-sm font-semibold">Pick @handle</div>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      Join global threads with a pseudonymous handle &amp; verified badge.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Medium Card Left (7 cols): Confidential Identity with Interactive Toggle */}
            <div className="hc-bento flex flex-col justify-between rounded-2xl p-6 md:col-span-7">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2">
                    <Lock className="h-5 w-5" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                    <h3 className="text-lg font-bold">Confidential Identity</h3>
                  </div>

                  <div
                    className="inline-flex rounded-lg border p-0.5 text-xs"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                    role="tablist"
                    aria-label="Identity visibility comparison"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={identityTab === 'sheerid'}
                      onClick={() => setIdentityTab('sheerid')}
                      className="cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors"
                      style={
                        identityTab === 'sheerid'
                          ? { backgroundColor: 'var(--accent-primary)', color: '#FFFFFF' }
                          : { color: 'var(--text-muted)' }
                      }
                    >
                      What SheerID checks
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={identityTab === 'public'}
                      onClick={() => setIdentityTab('public')}
                      className="cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors"
                      style={
                        identityTab === 'public'
                          ? { backgroundColor: 'var(--accent-primary)', color: '#FFFFFF' }
                          : { color: 'var(--text-muted)' }
                      }
                    >
                      What anyone sees
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Emails are AES-256-GCM encrypted at rest and every uploaded image has its EXIF and
                  GPS metadata stripped server-side.
                </p>

                <div
                  className="font-mono-meta rounded-xl border p-4 text-xs"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  {identityTab === 'sheerid' ? (
                    <ul className="space-y-2">
                      <li className="flex items-center justify-between gap-2">
                        <span style={{ color: 'var(--text-muted)' }}>enrollment_status</span>
                        <span>checked by SheerID</span>
                      </li>
                      <li className="flex items-center justify-between gap-2">
                        <span style={{ color: 'var(--text-muted)' }}>institution_name</span>
                        <span style={{ color: 'var(--accent-text)' }}>never stored by us</span>
                      </li>
                      <li className="flex items-center justify-between gap-2">
                        <span style={{ color: 'var(--text-muted)' }}>legal_name / dob</span>
                        <span style={{ color: 'var(--accent-text)' }}>never stored by us</span>
                      </li>
                    </ul>
                  ) : (
                    <ul className="space-y-2">
                      <li className="flex items-center justify-between gap-2">
                        <span style={{ color: 'var(--text-muted)' }}>handle</span>
                        <span style={{ color: 'var(--accent-micro)' }}>@quiet_compiler</span>
                      </li>
                      <li className="flex items-center justify-between gap-2">
                        <span style={{ color: 'var(--text-muted)' }}>verified_student</span>
                        <span style={{ color: 'var(--accent-micro)' }}>true</span>
                      </li>
                      <li className="flex items-center justify-between gap-2">
                        <span style={{ color: 'var(--text-muted)' }}>college / email</span>
                        <span style={{ color: 'var(--text-muted)' }}>omitted from API</span>
                      </li>
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* Medium Card Right (5 cols): All Colleges, All Countries + Topic Pills */}
            <div className="hc-bento flex flex-col justify-between rounded-2xl p-6 md:col-span-5">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2">
                  <Globe className="h-5 w-5" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                  <h3 className="text-lg font-bold">All Colleges, All Countries</h3>
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  No campus silos or institutional gatekeeping. Connect across borders by shared
                  courses, projects, and late-night exam prep.
                </p>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {TOPIC_PILLS.map((tag) => (
                  <span
                    key={tag}
                    className="font-mono-meta rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hc-hover"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Trust & Privacy Breakdown */}
        <section id="privacy-breakdown" className="scroll-mt-20 py-12 md:py-16">
          <div className="hc-bento overflow-hidden rounded-2xl">
            <div
              className="flex flex-wrap items-center justify-between gap-4 border-b px-6 py-5"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <div
                  className="font-mono-meta text-xs font-medium uppercase tracking-wider"
                  style={{ color: 'var(--accent-micro)' }}
                >
                  Data Minimization Contract
                </div>
                <h2 className="mt-1 text-xl font-bold tracking-[-0.02em]">
                  Clear boundaries on your data
                </h2>
              </div>
              <div className="flex items-center gap-4 text-xs font-medium">
                <Link to="/privacy" className="hover:underline" style={{ color: 'var(--accent-text)' }}>
                  Privacy Policy →
                </Link>
                <Link to="/guidelines" className="hover:underline" style={{ color: 'var(--accent-text)' }}>
                  Community Guidelines →
                </Link>
              </div>
            </div>

            <div className="grid divide-y md:grid-cols-2 md:divide-x md:divide-y-0" style={{ borderColor: 'var(--border-subtle)' }}>
              {/* Never stored or shown */}
              <div className="p-6" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="font-mono-meta mb-4 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Never stored or shown
                </div>
                <ul className="space-y-3 text-sm">
                  {NEVER_STORED.map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-muted)',
                        }}
                        aria-hidden="true"
                      >
                        <X className="h-3 w-3" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Always visible on your profile */}
              <div className="p-6" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="font-mono-meta mb-4 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-micro)' }}>
                  Always visible on your profile
                </div>
                <ul className="space-y-3 text-sm">
                  {ALWAYS_VISIBLE.map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--accent-micro)',
                        }}
                        aria-hidden="true"
                      >
                        <Check className="h-3 w-3" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 5. Minimal Footer */}
      <footer
        className="relative z-10 mt-8 border-t py-6"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="mx-auto flex max-w-6xl flex-col gap-4 px-4 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6"
          style={{ color: 'var(--text-muted)' }}
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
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

          <div className="flex flex-wrap items-center gap-2">
            <span>Part of the student ecosystem:</span>
            <a
              href={CAMPASSIST_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-meta inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors hc-hover"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            >
              CampAssist
              <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
            </a>
            <a
              href={STUDYOS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-meta inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors hc-hover"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            >
              StudyOS
              <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
