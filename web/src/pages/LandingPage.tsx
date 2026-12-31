import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from 'framer-motion'
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarClock,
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

const TOPIC_ROW_A = [
  '#CSTheory',
  '#Internships',
  '#ExamRants',
  '#GradSchool',
  '#Research',
  '#FinalsWeek',
]

const TOPIC_ROW_B = [
  '#OpenSource',
  '#CampusLife',
  '#StudyAbroad',
  '#Hackathons',
  '#LabNotes',
  '#SystemDesign',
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
  'Chosen display name and short bio',
  'Verified student badge',
  'Public posts, replies, and reposts',
  'Follower and following counts',
]

export function LandingPage() {
  const [inspectShield, setInspectShield] = useState(false)
  const [identityTab, setIdentityTab] = useState<'sheerid' | 'public'>('public')
  const [ecosystemTab, setEcosystemTab] = useState<'community' | 'campassist' | 'studyos'>('community')

  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001,
  })

  const spotlightRef = useRef<HTMLDivElement>(null)
  const handleSpotlightMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = spotlightRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`)
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`)
    el.style.setProperty('--spot-opacity', '1')
  }
  const handleSpotlightLeave = () => {
    spotlightRef.current?.style.setProperty('--spot-opacity', '0')
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col">
        {/* 1. Minimal Sticky Navbar */}
        <header
          className="hc-glass sticky top-0 z-30 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-12">
            <div className="flex items-center gap-6">
              <BrandMark to="/" />
              <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
                <a
                  href="#ecosystem"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Ecosystem
                </a>
                <a
                  href="#how-it-works"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  How it works
                </a>
                <a
                  href="#privacy-breakdown"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Privacy
                </a>
                <a
                  href={CAMPASSIST_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--md-primary)' }}
                >
                  CampAssist
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </nav>
            </div>

            <div className="flex items-center gap-2.5">
              <ThemeToggle />
              <Link to="/login" className="hc-btn-secondary px-4 py-1.5 text-sm">
                Log in
              </Link>
              <Link to="/signup" className="hc-btn-primary px-5 py-1.5 text-sm">
                Sign up
              </Link>
            </div>
          </div>

          {/* 2px Crimson scroll progress bar */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] origin-left"
            style={{
              scaleX,
              backgroundColor: 'var(--md-primary)',
            }}
          />
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 sm:px-8 lg:px-12">
          {/* 2. Split Hero with Live Preview Artifact */}
          <section className="grid items-center gap-12 py-16 md:py-24 lg:grid-cols-12 lg:gap-10">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
              className="space-y-6 lg:col-span-6"
            >
              {/* Teal verification status badge (pill) */}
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

              <h1 className="font-display text-[32px] font-bold leading-[1.08] tracking-[-0.75px] sm:text-5xl lg:text-[56px] lg:leading-[1.06] lg:tracking-[-1.5px]">
                A real conversation for students — without exposing who you are.
              </h1>

              <p
                className="max-w-xl text-base leading-relaxed sm:text-lg"
                style={{ color: 'var(--text-muted)' }}
              >
                HayonCampus connects verified college students across every country under a
                pseudonymous{' '}
                <span
                  className="font-mono-meta rounded-md px-1.5 py-0.5 text-sm font-bold"
                  style={{
                    backgroundColor: 'var(--bg-nested)',
                    color: 'var(--md-primary)',
                  }}
                >
                  @handle
                </span>
                . Your real name, email, and university stay strictly private.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/signup" className="hc-btn-primary px-6 py-3 text-sm sm:text-base">
                  Join HayonCampus
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a href="#how-it-works" className="hc-btn-secondary px-5 py-3 text-sm sm:text-base">
                  See how it works
                </a>
                <a
                  href={CAMPASSIST_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hc-btn-cobalt px-5 py-3 text-sm sm:text-base"
                >
                  Explore CampAssist
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </motion.div>

            {/* Hero Live Preview Frame (24px rounded, tonal layering) */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.06, ease: [0.2, 0, 0, 1] }}
              className="lg:col-span-6"
            >
              <div className="hc-bento rounded-[24px] p-6">
                {/* Privacy Shield Bar */}
                <div
                  className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b pb-4"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div
                    className="font-mono-meta inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--md-tertiary-container)',
                      color: 'var(--md-on-tertiary-container)',
                    }}
                  >
                    <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Name: Hidden · College: Hidden · EXIF: Stripped</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setInspectShield((v) => !v)}
                    className="font-mono-meta inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors hc-hover"
                    style={{
                      borderColor: inspectShield ? 'var(--md-primary)' : 'var(--border-subtle)',
                      color: inspectShield ? 'var(--md-primary)' : 'var(--text-muted)',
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

                {/* Animated Privacy Trace Drawer */}
                <AnimatePresence initial={false}>
                  {inspectShield && (
                    <motion.div
                      key="privacy-trace"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="hc-nested-tile font-mono-meta mb-5 grid grid-cols-2 gap-3 p-4 text-xs">
                        <div>
                          <div className="mb-1 text-[11px] opacity-65">PUBLIC PAYLOAD</div>
                          <div style={{ color: 'var(--md-tertiary)' }}>
                            handle: &quot;@quiet_compiler&quot;
                          </div>
                          <div style={{ color: 'var(--md-tertiary)' }}>verified: true</div>
                        </div>
                        <div>
                          <div className="mb-1 text-[11px] opacity-65">REDACTED AT SOURCE</div>
                          <div style={{ color: 'var(--text-muted)' }}>legalName: [not stored]</div>
                          <div style={{ color: 'var(--text-muted)' }}>
                            university: [not stored]
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Mocked Student Post */}
                <div className="flex gap-3.5">
                  <div
                    className="font-mono-meta flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--md-primary)',
                      color: 'var(--md-on-primary)',
                    }}
                    aria-hidden="true"
                  >
                    QC
                  </div>
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-[15px] font-semibold">Quiet Compiler</span>
                      <BadgeCheck
                        className="h-4 w-4 shrink-0"
                        style={{ color: 'var(--md-tertiary)' }}
                        aria-label="Verified student"
                      />
                      <span
                        className="font-mono-meta text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        @quiet_compiler · 4m
                      </span>
                    </div>

                    <p className="text-[15px] leading-[22px]">
                      Anyone else bombing their OS midterm and still somehow landing a systems
                      internship? Asking for my sanity.{' '}
                      <span className="font-medium" style={{ color: 'var(--md-secondary)' }}>
                        #Internships
                      </span>{' '}
                      <span className="font-medium" style={{ color: 'var(--md-secondary)' }}>
                        #CSTheory
                      </span>
                    </p>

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

                {/* Thread Replies (nested 12px tiles) */}
                <div className="mt-5 space-y-2.5">
                  <div className="hc-nested-tile flex gap-3 p-3.5">
                    <div
                      className="font-mono-meta flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                      style={{
                        backgroundColor: 'var(--md-secondary-container)',
                        color: 'var(--md-on-secondary-container)',
                      }}
                      aria-hidden="true"
                    >
                      MC
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-meta text-xs font-bold">@midnight_calc</span>
                        <BadgeCheck
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--md-tertiary)' }}
                          aria-hidden="true"
                        />
                        <span
                          className="font-mono-meta text-[11px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          · 2m
                        </span>
                      </div>
                      <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                        Failed page tables twice. Starting backend engineering next month. You’re
                        fine.
                      </p>
                    </div>
                  </div>

                  <div className="hc-nested-tile flex gap-3 p-3.5">
                    <div
                      className="font-mono-meta flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                      style={{
                        backgroundColor: 'var(--md-tertiary-container)',
                        color: 'var(--md-on-tertiary-container)',
                      }}
                      aria-hidden="true"
                    >
                      LC
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-meta text-xs font-bold">@lab_coffee</span>
                        <BadgeCheck
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--md-tertiary)' }}
                          aria-hidden="true"
                        />
                        <span
                          className="font-mono-meta text-[11px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          · 1m
                        </span>
                      </div>
                      <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                        Dropped a study guide in #CSTheory if anyone wants semaphore practice notes.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </section>

          {/* 3. Student Ecosystem Switcher (HayonCampus · CampAssist · StudyOS) */}
          <section id="ecosystem" className="scroll-mt-20 py-16 md:py-24">
            <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-xl space-y-2">
                <div
                  className="font-mono-meta text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--md-primary)' }}
                >
                  Academic OS ecosystem
                </div>
                <h2 className="font-display text-3xl font-semibold tracking-[-0.5px] sm:text-4xl">
                  One campus ecosystem, built for students
                </h2>
              </div>

              {/* Pill Segmented Control */}
              <div
                className="inline-flex self-start rounded-full border p-1 text-sm"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-nested)',
                }}
                role="tablist"
                aria-label="HayonCampus ecosystem apps"
              >
                {(
                  [
                    { id: 'community', label: 'HayonCampus' },
                    { id: 'campassist', label: 'CampAssist' },
                    { id: 'studyos', label: 'StudyOS' },
                  ] as const
                ).map((tab) => {
                  const active = ecosystemTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setEcosystemTab(tab.id)}
                      className="relative cursor-pointer rounded-full px-4 py-1.5 font-semibold transition-colors"
                      style={{
                        color: active ? 'var(--md-on-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="ecosystemPill"
                          transition={{ duration: 0.15, ease: 'easeOut' }}
                          className="absolute inset-0 rounded-full"
                          style={{ backgroundColor: 'var(--md-primary)' }}
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-12">
              {/* CampAssist Bento Card (Crimson anchor) */}
              <div
                className="hc-bento flex flex-col justify-between rounded-[24px] p-6 sm:p-8 md:col-span-6"
                style={{
                  borderColor:
                    ecosystemTab === 'campassist' ? 'var(--md-primary)' : 'var(--border-subtle)',
                }}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="font-mono-meta inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--color-btn-primary-soft)',
                        color: 'var(--md-primary)',
                      }}
                    >
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      Daily companion
                    </span>
                    <span
                      className="font-mono-meta text-xs font-bold"
                      style={{ color: 'var(--md-tertiary)' }}
                    >
                      Safe to skip: 2 lectures
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-semibold tracking-[-0.25px]">
                    CampAssist
                  </h3>
                  <p className="text-[15px] leading-[22px]" style={{ color: 'var(--text-muted)' }}>
                    Live timetable sync, safe-bunk attendance math, exam schedules, and instant
                    campus updates without spreadsheet chaos.
                  </p>
                </div>
                <div className="mt-6">
                  <a
                    href={CAMPASSIST_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hc-btn-primary px-5 py-2.5 text-sm"
                  >
                    Explore CampAssist
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* StudyOS Bento Card (Cobalt Sky anchor) */}
              <div
                className="hc-bento flex flex-col justify-between rounded-[24px] p-6 sm:p-8 md:col-span-6"
                style={{
                  borderColor:
                    ecosystemTab === 'studyos' ? 'var(--md-secondary)' : 'var(--border-subtle)',
                }}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="font-mono-meta inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--md-secondary-container)',
                        color: 'var(--md-on-secondary-container)',
                      }}
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      Academic workspace
                    </span>
                    <span
                      className="font-mono-meta text-xs font-bold"
                      style={{ color: 'var(--md-secondary)' }}
                    >
                      Notes vault · Squads
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-semibold tracking-[-0.25px]">
                    StudyOS
                  </h3>
                  <p className="text-[15px] leading-[22px]" style={{ color: 'var(--text-muted)' }}>
                    Verified peer notes vault, virtual study rooms, lab repositories, and hackathon
                    team finder built for collaborative semesters.
                  </p>
                </div>
                <div className="mt-6">
                  <a
                    href={STUDYOS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hc-btn-cobalt px-5 py-2.5 text-sm"
                  >
                    Open StudyOS
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Asymmetric Bento Grid: SheerID · Confidential Identity · Global Topics */}
          <section id="how-it-works" className="scroll-mt-20 py-16 md:py-24">
            <div className="mb-8 max-w-xl space-y-2">
              <div
                className="font-mono-meta text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--md-tertiary)' }}
              >
                How verification works
              </div>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.5px] sm:text-4xl">
                Verified entry. Zero identity footprint.
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-12">
              {/* Full-width SheerID Card */}
              <div className="hc-bento rounded-[24px] p-6 sm:p-8 md:col-span-12">
                <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                  <div className="max-w-md space-y-2">
                    <div className="inline-flex items-center gap-2">
                      <ShieldCheck
                        className="h-5 w-5"
                        style={{ color: 'var(--md-tertiary)' }}
                        aria-hidden="true"
                      />
                      <h3 className="font-display text-xl font-semibold">SheerID verified</h3>
                    </div>
                    <p className="text-[15px] leading-[22px]" style={{ color: 'var(--text-muted)' }}>
                      Every member proves active college or university enrollment before posting or
                      messaging — keeping bots and outsiders out.
                    </p>
                  </div>

                  <div className="grid flex-1 gap-4 sm:grid-cols-3">
                    <div className="hc-nested-tile p-4">
                      <div className="flex items-center justify-between">
                        <span
                          className="font-mono-meta text-xs font-bold"
                          style={{ color: 'var(--md-primary)' }}
                        >
                          01
                        </span>
                        <UserCheck
                          className="h-4 w-4"
                          style={{ color: 'var(--text-muted)' }}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="mt-2.5 text-sm font-semibold">Verify status</div>
                      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        Confirm active enrollment on SheerID’s hosted flow.
                      </p>
                    </div>

                    <div className="hc-nested-tile p-4">
                      <div className="flex items-center justify-between">
                        <span
                          className="font-mono-meta text-xs font-bold"
                          style={{ color: 'var(--md-tertiary)' }}
                        >
                          02
                        </span>
                        <Trash2
                          className="h-4 w-4"
                          style={{ color: 'var(--text-muted)' }}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="mt-2.5 text-sm font-semibold">Details discarded</div>
                      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        Only a verified boolean and expiry are saved. Zero PII kept.
                      </p>
                    </div>

                    <div className="hc-nested-tile p-4">
                      <div className="flex items-center justify-between">
                        <span
                          className="font-mono-meta text-xs font-bold"
                          style={{ color: 'var(--md-secondary)' }}
                        >
                          03
                        </span>
                        <BadgeCheck
                          className="h-4 w-4"
                          style={{ color: 'var(--md-tertiary)' }}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="mt-2.5 text-sm font-semibold">Pick @handle</div>
                      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        Join global student threads with a verified badge.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Confidential Identity (7 cols) */}
              <div className="hc-bento flex flex-col justify-between rounded-[24px] p-6 sm:p-7 md:col-span-7">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2">
                      <Lock
                        className="h-5 w-5"
                        style={{ color: 'var(--md-primary)' }}
                        aria-hidden="true"
                      />
                      <h3 className="font-display text-xl font-semibold">Confidential identity</h3>
                    </div>

                    <div
                      className="inline-flex rounded-full border p-0.5 text-xs"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: 'var(--bg-nested)',
                      }}
                      role="tablist"
                      aria-label="Identity visibility comparison"
                    >
                      {(
                        [
                          { id: 'sheerid', label: 'What SheerID checks' },
                          { id: 'public', label: 'What anyone sees' },
                        ] as const
                      ).map((tab) => {
                        const active = identityTab === tab.id
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setIdentityTab(tab.id)}
                            className="relative cursor-pointer rounded-full px-3 py-1 font-semibold transition-colors"
                            style={{
                              color: active ? 'var(--md-on-primary)' : 'var(--text-muted)',
                            }}
                          >
                            {active && (
                              <motion.span
                                layoutId="identityTogglePill"
                                transition={{ duration: 0.15, ease: 'easeOut' }}
                                className="absolute inset-0 rounded-full"
                                style={{ backgroundColor: 'var(--md-primary)' }}
                              />
                            )}
                            <span className="relative z-10">{tab.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <p className="text-[15px] leading-[22px]" style={{ color: 'var(--text-muted)' }}>
                    Emails are AES-256-GCM encrypted at rest and every uploaded image has its EXIF
                    and GPS metadata stripped server-side.
                  </p>

                  <div className="hc-nested-tile font-mono-meta min-h-[112px] p-4 text-xs">
                    <AnimatePresence mode="wait">
                      {identityTab === 'sheerid' ? (
                        <motion.ul
                          key="sheerid"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.15, ease: 'easeOut' }}
                          className="space-y-2.5"
                        >
                          <li className="flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--text-muted)' }}>enrollment_status</span>
                            <span>checked by SheerID</span>
                          </li>
                          <li className="flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--text-muted)' }}>institution_name</span>
                            <span style={{ color: 'var(--md-primary)' }}>never stored by us</span>
                          </li>
                          <li className="flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--text-muted)' }}>legal_name / dob</span>
                            <span style={{ color: 'var(--md-primary)' }}>never stored by us</span>
                          </li>
                        </motion.ul>
                      ) : (
                        <motion.ul
                          key="public"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.15, ease: 'easeOut' }}
                          className="space-y-2.5"
                        >
                          <li className="flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--text-muted)' }}>handle</span>
                            <span className="font-bold">@quiet_compiler</span>
                          </li>
                          <li className="flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--text-muted)' }}>verified_student</span>
                            <span
                              className="inline-flex items-center gap-1.5 font-bold"
                              style={{ color: 'var(--md-tertiary)' }}
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: 'var(--md-tertiary)' }}
                                aria-hidden="true"
                              />
                              true
                            </span>
                          </li>
                          <li className="flex items-center justify-between gap-2">
                            <span style={{ color: 'var(--text-muted)' }}>college / email</span>
                            <span style={{ color: 'var(--text-muted)' }}>omitted from API</span>
                          </li>
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* All Colleges, All Countries (5 cols) */}
              <div className="hc-bento flex flex-col justify-between overflow-hidden rounded-[24px] p-6 sm:p-7 md:col-span-5">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2">
                    <Globe
                      className="h-5 w-5"
                      style={{ color: 'var(--md-secondary)' }}
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-xl font-semibold">
                      All colleges, all countries
                    </h3>
                  </div>
                  <p className="text-[15px] leading-[22px]" style={{ color: 'var(--text-muted)' }}>
                    No campus silos or institutional gatekeeping. Connect across borders by shared
                    courses, internships, and exam prep.
                  </p>
                </div>

                <div className="hc-marquee-group mt-6 space-y-2.5">
                  <div className="hc-marquee-mask">
                    <div className="hc-marquee-track-left">
                      {[...TOPIC_ROW_A, ...TOPIC_ROW_A].map((tag, idx) => (
                        <span
                          key={`a-${tag}-${idx}`}
                          className="hc-topic-pill font-mono-meta shrink-0 px-3 py-1 text-xs font-bold"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="hc-marquee-mask">
                    <div className="hc-marquee-track-right">
                      {[...TOPIC_ROW_B, ...TOPIC_ROW_B].map((tag, idx) => (
                        <span
                          key={`b-${tag}-${idx}`}
                          className="hc-topic-pill font-mono-meta shrink-0 px-3 py-1 text-xs font-bold"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 5. Data Minimization Contract */}
          <section id="privacy-breakdown" className="scroll-mt-20 py-16 md:py-24">
            <div
              ref={spotlightRef}
              onMouseMove={handleSpotlightMove}
              onMouseLeave={handleSpotlightLeave}
              className="hc-bento hc-spotlight-card overflow-hidden rounded-[24px]"
            >
              <div
                className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b px-6 py-5 sm:px-8"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <div
                    className="font-mono-meta text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--md-tertiary)' }}
                  >
                    Data minimization contract
                  </div>
                  <h2 className="font-display mt-1 text-2xl font-semibold tracking-[-0.25px]">
                    Clear boundaries on your data
                  </h2>
                </div>
                <div className="flex items-center gap-4 text-sm font-semibold">
                  <Link
                    to="/privacy"
                    className="hover:underline"
                    style={{ color: 'var(--md-secondary)' }}
                  >
                    Privacy policy →
                  </Link>
                  <Link
                    to="/guidelines"
                    className="hover:underline"
                    style={{ color: 'var(--md-secondary)' }}
                  >
                    Community guidelines →
                  </Link>
                </div>
              </div>

              <div
                className="relative z-10 grid divide-y md:grid-cols-2 md:divide-x md:divide-y-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="p-6 sm:p-8" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div
                    className="font-mono-meta mb-4 text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Never stored or shown
                  </div>
                  <ul className="space-y-3 text-[15px]">
                    {NEVER_STORED.map((item, idx) => (
                      <motion.li
                        key={item}
                        initial={{ opacity: 0, y: 6 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.2, delay: idx * 0.05, ease: 'easeOut' }}
                        className="flex items-center gap-3"
                      >
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: 'var(--bg-nested)',
                            color: 'var(--text-muted)',
                          }}
                          aria-hidden="true"
                        >
                          <X className="h-3.5 w-3.5" />
                        </span>
                        <span>{item}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>

                <div className="p-6 sm:p-8" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div
                    className="font-mono-meta mb-4 text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--md-tertiary)' }}
                  >
                    Always visible on your profile
                  </div>
                  <ul className="space-y-3 text-[15px]">
                    {ALWAYS_VISIBLE.map((item, idx) => (
                      <motion.li
                        key={item}
                        initial={{ opacity: 0, y: 6 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.2, delay: idx * 0.05, ease: 'easeOut' }}
                        className="flex items-center gap-3"
                      >
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: 'var(--md-tertiary-container)',
                            color: 'var(--md-on-tertiary-container)',
                          }}
                          aria-hidden="true"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <span>{item}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* 6. Minimal Footer */}
        <footer
          className="mt-8 border-t py-8"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="mx-auto flex max-w-[1280px] flex-col gap-4 px-5 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12"
            style={{ color: 'var(--text-muted)' }}
          >
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <span>© {CURRENT_YEAR} HayonCampus</span>
              <Link to="/privacy" className="hover:underline">
                Privacy policy
              </Link>
              <Link to="/terms" className="hover:underline">
                Terms of service
              </Link>
              <Link to="/guidelines" className="hover:underline">
                Community guidelines
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span>Part of the student ecosystem:</span>
              <a
                href={CAMPASSIST_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors hc-hover"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--md-primary)',
                }}
              >
                <GraduationCap className="h-3 w-3" aria-hidden="true" />
                CampAssist
                <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
              </a>
              <a
                href={STUDYOS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors hc-hover"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--md-secondary)',
                }}
              >
                StudyOS
                <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
              </a>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  )
}
