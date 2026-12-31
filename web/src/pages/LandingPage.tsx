import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from 'framer-motion'
import {
  ArrowRight,
  BadgeCheck,
  Check,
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
import { GlobalNetworkCanvas } from '../components/GlobalNetworkCanvas.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'

const CURRENT_YEAR = new Date().getFullYear()
const CAMPASSIST_URL = 'https://campassist.hayoncampus.in'

const HERO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1]
const PANEL_EASE: [number, number, number, number] = [0.2, 0, 0, 1]

const VERIFICATION_STEPS = [
  {
    num: '01',
    title: 'Verify status',
    short: 'Confirm active college or university enrollment via SheerID’s hosted flow.',
    inspectorTitle: 'Step 1 of 3 · Hosted SheerID handoff',
    inspectorDesc:
      'Your enrollment check happens directly on SheerID. HayonCampus receives only an opaque tracking ID and verification outcome.',
    fields: [
      { key: 'provider', value: 'sheerid_hosted_v2', tone: 'primary' as const },
      { key: 'email_at_rest', value: 'AES-256-GCM encrypted', tone: 'teal' as const },
      { key: 'university_stored', value: 'false', tone: 'pink' as const },
    ],
  },
  {
    num: '02',
    title: 'Details discarded',
    short: 'Legal name, DOB, and school are discarded immediately after verification.',
    inspectorTitle: 'Step 2 of 3 · Zero-PII persistence',
    inspectorDesc:
      'We persist only a verified boolean and expiration date. Every uploaded photo has EXIF, camera, and GPS metadata stripped server-side.',
    fields: [
      { key: 'legal_name', value: '[discarded at source]', tone: 'pink' as const },
      { key: 'date_of_birth', value: '[never collected]', tone: 'pink' as const },
      { key: 'exif_gps_metadata', value: 'stripped on upload', tone: 'teal' as const },
    ],
  },
  {
    num: '03',
    title: 'Pick @handle',
    short: 'Choose a pseudonymous @handle and join verified global student threads.',
    inspectorTitle: 'Step 3 of 3 · Public pseudonymous profile',
    inspectorDesc:
      'Other students see only your chosen @handle, display name, bio, and Verified Student badge — never your campus or email.',
    fields: [
      { key: 'public_handle', value: '@quiet_compiler', tone: 'primary' as const },
      { key: 'verified_student', value: 'true', tone: 'teal' as const },
      { key: 'campus_exposure', value: 'none (global)', tone: 'teal' as const },
    ],
  },
]

const MARQUEE_TAGS = [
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
  '#LabNotes',
  '#SystemDesign',
]

const NEVER_STORED = [
  'Legal or real name',
  'Date of birth',
  'College or university name',
  'Email address (never shown to other users)',
  'Photo EXIF, camera, or GPS metadata',
]

const ALWAYS_VISIBLE = [
  'Pseudonymous @handle',
  'Chosen display name and short bio',
  'Verified student badge',
  'Public posts, replies, and reposts',
  'Follower and following counts',
]

const STRIPPED_API_PAYLOAD = `{
  "id": "8492",
  "author": {
    "handle": "@quiet_compiler",
    "displayName": "Quiet Compiler",
    "verified": true
  },
  "body": "Anyone else bombing their OS midterm and still somehow landing a systems internship? #Internships #CSTheory",
  "privacy": {
    "legalName": null,
    "college": null,
    "email": null,
    "exifStripped": true
  }
}`

export function LandingPage() {
  const [heroTab, setHeroTab] = useState<'thread' | 'inspect'>('thread')
  const [activeStep, setActiveStep] = useState(0)

  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001,
  })

  const currentStep = VERIFICATION_STEPS[activeStep]

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen flex-col overflow-x-clip">
        {/* 1. Sticky Translucent Header */}
        <header
          className="hc-glass sticky top-0 z-30 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-12">
            <div className="flex items-center gap-6">
              <BrandMark to="/" />
              <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
                <a
                  href="#verification"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  How it works
                </a>
                <a
                  href="#topics"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Global topics
                </a>
                <a
                  href="#privacy"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Privacy
                </a>
                <a
                  href={CAMPASSIST_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-semibold"
                  style={{ color: 'var(--md-secondary)' }}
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

          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] origin-left"
            style={{ scaleX, backgroundColor: 'var(--md-primary)' }}
          />
        </header>

        <main className="relative z-10 mx-auto w-full max-w-[1280px] flex-1 px-5 sm:px-8 lg:px-12">
          {/* 2. Split Hero + Segmented Privacy Post Inspector */}
          <section className="relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-12 lg:gap-10">
            {/* Subtle interactive 3D student constellation behind hero */}
            <GlobalNetworkCanvas
              variant="hero"
              className="pointer-events-none absolute -inset-x-8 -inset-y-4 z-0 opacity-75"
            />

            {/* Left Copy with Staggered Entrance (0ms, 70ms, 140ms, 200ms) */}
            <div className="relative z-10 space-y-6 lg:col-span-6">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0, ease: HERO_EASE }}
                className="font-mono-meta inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--md-tertiary-container)',
                  color: 'var(--md-on-tertiary-container)',
                }}
              >
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span
                    className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                    style={{ backgroundColor: 'var(--md-tertiary)' }}
                  />
                  <span
                    className="relative inline-flex h-2 w-2 rounded-full"
                    style={{ backgroundColor: 'var(--md-tertiary)' }}
                  />
                </span>
                Verified students only · Worldwide
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.07, ease: HERO_EASE }}
                className="font-display text-[34px] font-bold leading-[1.06] tracking-[-0.75px] sm:text-5xl lg:text-[64px] lg:leading-[68px] lg:tracking-[-1.5px]"
              >
                A real conversation for students — without exposing who you are.
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.14, ease: HERO_EASE }}
                className="max-w-xl text-base leading-relaxed sm:text-lg"
                style={{ color: 'var(--text-muted)' }}
              >
                Borderless, pseudonymous conversations exclusively for verified college students.
                Verify once with SheerID, pick an{' '}
                <span
                  className="font-mono-meta rounded-md px-1.5 py-0.5 text-sm font-bold"
                  style={{
                    backgroundColor: 'var(--color-btn-primary-soft)',
                    color: 'var(--md-primary)',
                  }}
                >
                  @handle
                </span>
                , and speak freely with zero campus selection or university exposure.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.2, ease: HERO_EASE }}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                <Link to="/signup" className="hc-btn-primary px-6 py-3 text-sm sm:text-base">
                  Join HayonCampus
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a href="#verification" className="hc-btn-secondary px-5 py-3 text-sm sm:text-base">
                  See how it works
                </a>
                <a
                  href={CAMPASSIST_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hc-btn-pink px-5 py-3 text-sm sm:text-base"
                >
                  <GraduationCap className="h-4 w-4" aria-hidden="true" />
                  Go to CampAssist
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </motion.div>
            </div>

            {/* Right: Segmented Privacy Post Inspector */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.2, ease: HERO_EASE }}
              className="relative z-10 lg:col-span-6"
            >
              <div className="hc-bento rounded-[24px] p-5 sm:p-6">
                {/* Privacy Bar + Segmented Live Thread | Inspect Pill Toggle */}
                <div
                  className="mb-5 flex flex-wrap items-center justify-between gap-2.5 border-b pb-4"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div
                    className="font-mono-meta inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--md-tertiary-container)',
                      color: 'var(--md-on-tertiary-container)',
                    }}
                  >
                    <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Name: Hidden · College: Hidden · EXIF: Stripped</span>
                  </div>

                  <div
                    className="inline-flex rounded-full border p-0.5 text-xs"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-nested)',
                    }}
                    role="tablist"
                    aria-label="Post view mode"
                  >
                    {(
                      [
                        { id: 'thread', label: 'Live Thread' },
                        { id: 'inspect', label: 'Inspect' },
                      ] as const
                    ).map((tab) => {
                      const active = heroTab === tab.id
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setHeroTab(tab.id)}
                          className="relative cursor-pointer rounded-full px-3 py-1 font-semibold transition-colors"
                          style={{
                            color: active ? 'var(--md-on-primary)' : 'var(--text-muted)',
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="heroPostModePill"
                              transition={{ duration: 0.2, ease: PANEL_EASE }}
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

                {/* Animated Live Thread vs Stripped API Payload */}
                <AnimatePresence mode="wait">
                  {heroTab === 'thread' ? (
                    <motion.div
                      key="live-thread"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28, ease: PANEL_EASE }}
                    >
                      {/* Primary Mocked Post */}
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
                              className="font-mono-meta text-xs font-bold"
                              style={{ color: 'var(--md-primary)' }}
                            >
                              @quiet_compiler
                            </span>
                            <span
                              className="font-mono-meta text-xs"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              · 4m
                            </span>
                          </div>

                          <p className="text-[15px] leading-[22px]">
                            Anyone else bombing their OS midterm and still somehow landing a systems
                            internship? Asking for my sanity.
                          </p>

                          <div className="flex flex-wrap gap-2">
                            <span
                              className="font-mono-meta rounded-full px-2.5 py-0.5 text-xs font-bold"
                              style={{
                                backgroundColor: 'var(--color-btn-primary-soft)',
                                color: 'var(--md-primary)',
                              }}
                            >
                              #Internships
                            </span>
                            <span
                              className="font-mono-meta rounded-full px-2.5 py-0.5 text-xs font-bold"
                              style={{
                                backgroundColor: 'var(--md-secondary-container)',
                                color: 'var(--md-on-secondary-container)',
                              }}
                            >
                              #CSTheory
                            </span>
                          </div>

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

                      {/* Replies */}
                      <div className="mt-5 space-y-2.5">
                        <div className="hc-nested-tile flex gap-3 p-3.5">
                          <div
                            className="font-mono-meta flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--color-btn-primary-soft)',
                              color: 'var(--md-primary)',
                            }}
                            aria-hidden="true"
                          >
                            MC
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="font-mono-meta text-xs font-bold"
                                style={{ color: 'var(--md-primary)' }}
                              >
                                @midnight_calc
                              </span>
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
                              Failed page tables twice. Starting backend engineering next month.
                              You’re fine.
                            </p>
                          </div>
                        </div>

                        <div className="hc-nested-tile flex gap-3 p-3.5">
                          <div
                            className="font-mono-meta flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--md-secondary-container)',
                              color: 'var(--md-on-secondary-container)',
                            }}
                            aria-hidden="true"
                          >
                            LC
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="font-mono-meta text-xs font-bold"
                                style={{ color: 'var(--md-primary)' }}
                              >
                                @lab_coffee
                              </span>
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
                              Dropped a study guide in #CSTheory if anyone wants semaphore practice
                              notes.
                            </p>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="inspect-payload"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28, ease: PANEL_EASE }}
                      className="space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="font-mono-meta rounded-full px-3 py-1 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--color-btn-primary-soft)',
                            color: 'var(--md-primary)',
                          }}
                        >
                          GET /v1/posts/8492
                        </span>
                        <span
                          className="font-mono-meta text-xs font-bold"
                          style={{ color: 'var(--md-tertiary)' }}
                        >
                          200 OK · PII stripped
                        </span>
                      </div>
                      <pre
                        className="hc-nested-tile font-mono-meta overflow-x-auto p-4 text-xs leading-relaxed"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <code>{STRIPPED_API_PAYLOAD}</code>
                      </pre>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </section>

          {/* 3. How Verification Works (#verification) */}
          <motion.section
            id="verification"
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.35, ease: HERO_EASE }}
            className="scroll-mt-20 py-16 md:py-24"
          >
            <div className="mb-10 max-w-2xl space-y-3">
              <div
                className="font-mono-meta inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--md-tertiary-container)',
                  color: 'var(--md-on-tertiary-container)',
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                SheerID verified
              </div>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.5px] sm:text-4xl">
                Verified entry. Zero identity footprint.
              </h2>
              <p className="text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Step through how we confirm active student status without storing your name, date of
                birth, or university.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Interactive 3-step selector */}
              <div className="space-y-3 lg:col-span-5" role="tablist" aria-label="Verification steps">
                {VERIFICATION_STEPS.map((step, idx) => {
                  const selected = activeStep === idx
                  const StepIcon = idx === 0 ? UserCheck : idx === 1 ? Trash2 : BadgeCheck
                  return (
                    <button
                      key={step.num}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveStep(idx)}
                      className="hc-bento flex w-full cursor-pointer items-start gap-4 rounded-[20px] p-5 text-left active:scale-[0.98]"
                      style={{
                        borderColor: selected ? 'var(--md-primary)' : 'var(--border-subtle)',
                      }}
                    >
                      <span
                        className="font-mono-meta flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                        style={
                          selected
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
                        {step.num}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-base font-semibold">{step.title}</span>
                          <StepIcon
                            className="h-4 w-4 shrink-0"
                            style={{
                              color: selected ? 'var(--md-primary)' : 'var(--text-muted)',
                            }}
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                          {step.short}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Confidential Identity Inspector */}
              <div className="lg:col-span-7">
                <div className="hc-bento flex h-full flex-col justify-between rounded-[24px] p-6 sm:p-8">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2">
                      <Lock
                        className="h-5 w-5"
                        style={{ color: 'var(--md-primary)' }}
                        aria-hidden="true"
                      />
                      <h3 className="font-display text-xl font-semibold">
                        Confidential Identity Inspector
                      </h3>
                    </div>
                    <span
                      className="font-mono-meta rounded-full px-3 py-1 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--bg-nested)',
                        color: 'var(--md-primary)',
                      }}
                    >
                      Step {activeStep + 1} of 3
                    </span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentStep.num}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28, ease: PANEL_EASE }}
                      className="flex-1 space-y-5"
                    >
                      <div>
                        <div className="font-display text-lg font-semibold">
                          {currentStep.inspectorTitle}
                        </div>
                        <p
                          className="mt-1.5 text-[15px] leading-[22px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {currentStep.inspectorDesc}
                        </p>
                      </div>

                      <div className="hc-nested-tile font-mono-meta space-y-3 p-5 text-xs">
                        {currentStep.fields.map((field) => {
                          const toneColor =
                            field.tone === 'primary'
                              ? 'var(--md-primary)'
                              : field.tone === 'pink'
                                ? 'var(--md-secondary)'
                                : 'var(--md-tertiary)'
                          return (
                            <div
                              key={field.key}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <span style={{ color: 'var(--text-muted)' }}>{field.key}</span>
                              <span className="font-bold" style={{ color: toneColor }}>
                                {field.value}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  <div
                    className="mt-6 flex flex-wrap items-center gap-3 border-t pt-4 text-xs"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <span className="font-mono-meta">AES-256-GCM encrypted at rest</span>
                    <span>·</span>
                    <span className="font-mono-meta">EXIF &amp; GPS stripped on upload</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.section>

          {/* 4. Global Reach + Edge-Masked Hashtag Marquee (#topics) */}
          <motion.section
            id="topics"
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.35, ease: HERO_EASE }}
            className="scroll-mt-20 py-16 md:py-24"
          >
            <div className="hc-bento relative overflow-hidden rounded-[24px] p-6 sm:p-10">
              <div className="mb-8 grid items-center gap-8 lg:grid-cols-12">
                <div className="space-y-2.5 lg:col-span-7">
                  <div className="inline-flex items-center gap-2">
                    <Globe
                      className="h-5 w-5"
                      style={{ color: 'var(--md-primary)' }}
                      aria-hidden="true"
                    />
                    <span
                      className="font-mono-meta text-xs font-bold uppercase tracking-wider"
                      style={{ color: 'var(--md-primary)' }}
                    >
                      Borderless student topics
                    </span>
                  </div>
                  <h2 className="font-display text-3xl font-semibold tracking-[-0.5px] sm:text-4xl">
                    All colleges, all countries
                  </h2>
                  <p className="text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    No university walls or institutional silos. Follow topics across every campus
                    worldwide — hover to pause.
                  </p>
                </div>

                {/* Interactive Three.js 3D Orbital Student Globe */}
                <div className="flex justify-center lg:col-span-5 lg:justify-end">
                  <GlobalNetworkCanvas
                    variant="globe"
                    className="h-52 w-52 sm:h-60 sm:w-60"
                  />
                </div>
              </div>

              <div className="hc-marquee-group">
                <div className="hc-marquee-mask py-1">
                  <div className="hc-marquee-track-left">
                    {[...MARQUEE_TAGS, ...MARQUEE_TAGS].map((tag, idx) => {
                      const isBlue = tag === '#Internships'
                      const isPink = tag === '#CSTheory'
                      const pillStyle = isBlue
                        ? {
                            backgroundColor: 'var(--color-btn-primary-soft)',
                            color: 'var(--md-primary)',
                            borderColor: 'var(--md-primary)',
                          }
                        : isPink
                          ? {
                              backgroundColor: 'var(--md-secondary-container)',
                              color: 'var(--md-on-secondary-container)',
                              borderColor: 'transparent',
                            }
                          : undefined
                      return (
                        <span
                          key={`${tag}-${idx}`}
                          className="hc-topic-pill font-mono-meta shrink-0 px-4 py-2 text-sm font-bold"
                          style={pillStyle}
                        >
                          {tag}
                        </span>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          </motion.section>

          {/* 5. Data Minimization Contract (#privacy) */}
          <motion.section
            id="privacy"
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.35, ease: HERO_EASE }}
            className="scroll-mt-20 py-16 md:py-24"
          >
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl space-y-2">
                <div
                  className="font-mono-meta text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--md-tertiary)' }}
                >
                  Data minimization contract
                </div>
                <h2 className="font-display text-3xl font-semibold tracking-[-0.5px] sm:text-4xl">
                  Clear boundaries on your data
                </h2>
              </div>
              <div className="flex items-center gap-4 text-sm font-semibold">
                <Link
                  to="/privacy"
                  className="hover:underline"
                  style={{ color: 'var(--md-primary)' }}
                >
                  Privacy policy →
                </Link>
                <Link
                  to="/guidelines"
                  className="hover:underline"
                  style={{ color: 'var(--md-primary)' }}
                >
                  Community guidelines →
                </Link>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {/* NEVER STORED OR SHOWN (Vibrant Pink badges) */}
              <div className="hc-bento rounded-[24px] p-6 sm:p-8">
                <div
                  className="font-mono-meta mb-5 inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
                  style={{
                    backgroundColor: 'var(--md-secondary-container)',
                    color: 'var(--md-on-secondary-container)',
                  }}
                >
                  Never stored or shown
                </div>
                <ul className="space-y-3.5 text-[15px]">
                  {NEVER_STORED.map((item) => (
                    <li key={item} className="flex items-center gap-3">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: 'var(--md-secondary-container)',
                          color: 'var(--md-on-secondary-container)',
                        }}
                        aria-hidden="true"
                      >
                        <X className="h-3.5 w-3.5" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* ALWAYS VISIBLE ON YOUR PROFILE (Deep Teal badges) */}
              <div className="hc-bento rounded-[24px] p-6 sm:p-8">
                <div
                  className="font-mono-meta mb-5 inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
                  style={{
                    backgroundColor: 'var(--md-tertiary-container)',
                    color: 'var(--md-on-tertiary-container)',
                  }}
                >
                  Always visible on your profile
                </div>
                <ul className="space-y-3.5 text-[15px]">
                  {ALWAYS_VISIBLE.map((item) => (
                    <li key={item} className="flex items-center gap-3">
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
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.section>

          {/* 6. Closing CTA */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.35, ease: HERO_EASE }}
            className="py-12 md:py-20"
          >
            <div className="hc-bento flex flex-col items-start justify-between gap-6 rounded-[24px] p-8 sm:p-10 md:flex-row md:items-center">
              <div className="max-w-xl space-y-2">
                <h2 className="font-display text-3xl font-semibold tracking-[-0.5px] sm:text-4xl">
                  Ready to join the conversation?
                </h2>
                <p className="text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Verify your active student status in under two minutes and claim your pseudonymous{' '}
                  <span className="font-mono-meta font-bold" style={{ color: 'var(--md-primary)' }}>
                    @handle
                  </span>
                  .
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link to="/signup" className="hc-btn-primary px-6 py-3 text-sm sm:text-base">
                  Join HayonCampus
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href={CAMPASSIST_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hc-btn-pink px-5 py-3 text-sm sm:text-base"
                >
                  Go to CampAssist
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </motion.section>
        </main>

        {/* 7. Clean 3-Column Footer (Zero StudyOS mentions) */}
        <footer
          className="relative z-10 mt-8 border-t py-12"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="mx-auto grid max-w-[1280px] gap-8 px-5 sm:px-8 md:grid-cols-3 lg:px-12">
            <div className="space-y-3">
              <BrandMark to="/" />
              <p className="max-w-xs text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Borderless, SheerID-verified student conversations under pseudonymous @handles.
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                © {CURRENT_YEAR} HayonCampus
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="font-display font-semibold">Platform</div>
              <ul className="space-y-2" style={{ color: 'var(--text-muted)' }}>
                <li>
                  <a href="#verification" className="hover:underline">
                    How verification works
                  </a>
                </li>
                <li>
                  <a href="#topics" className="hover:underline">
                    Global topics
                  </a>
                </li>
                <li>
                  <a
                    href={CAMPASSIST_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium hover:underline"
                    style={{ color: 'var(--md-secondary)' }}
                  >
                    Go to CampAssist
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="font-display font-semibold">Legal &amp; safety</div>
              <ul className="space-y-2" style={{ color: 'var(--text-muted)' }}>
                <li>
                  <Link to="/privacy" className="hover:underline">
                    Privacy policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:underline">
                    Terms of service
                  </Link>
                </li>
                <li>
                  <Link to="/guidelines" className="hover:underline">
                    Community guidelines
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  )
}
