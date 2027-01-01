import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
} from 'framer-motion'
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

const MANIFESTO_TICKER = [
  '0% REAL NAMES STORED',
  '100% SHEERID VERIFIED',
  'ALL COLLEGES · ALL COUNTRIES',
  'EXIF & GPS STRIPPED',
  'PSEUDONYMOUS @HANDLES',
  'AES-256-GCM ENCRYPTED',
]

const VERIFICATION_STEPS = [
  {
    num: '01',
    title: 'Verify status',
    short: 'Confirm active college or university enrollment via SheerID’s hosted flow.',
    inspectorTitle: 'Step 1 of 3 · Hosted SheerID handoff',
    inspectorDesc:
      'Your enrollment check happens directly on SheerID. HayonCampus receives only an opaque tracking ID and verification outcome.',
    fields: [
      { key: 'provider', value: 'sheerid_hosted_v2', tone: 'violet' as const },
      { key: 'email_at_rest', value: 'AES-256-GCM encrypted', tone: 'lime' as const },
      { key: 'university_stored', value: 'false', tone: 'muted' as const },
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
      { key: 'legal_name', value: '[discarded at source]', tone: 'muted' as const },
      { key: 'date_of_birth', value: '[never collected]', tone: 'muted' as const },
      { key: 'exif_gps_metadata', value: 'stripped on upload', tone: 'lime' as const },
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
      { key: 'public_handle', value: '@quiet_compiler', tone: 'violet' as const },
      { key: 'verified_student', value: 'true', tone: 'lime' as const },
      { key: 'campus_exposure', value: 'none (global)', tone: 'lime' as const },
    ],
  },
]

const MARQUEE_ROW_A = [
  '#CSTheory',
  '#Internships',
  '#ExamRants',
  '#GradSchool',
  '#Research',
  '#FinalsWeek',
]

const MARQUEE_ROW_B = [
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

  // MotionSites-style 3D magnetic card tilt on the Hero Privacy Post Inspector
  const tiltX = useMotionValue(0)
  const tiltY = useMotionValue(0)
  const rotateX = useSpring(tiltX, { stiffness: 220, damping: 24 })
  const rotateY = useSpring(tiltY, { stiffness: 220, damping: 24 })

  const handleHeroTiltMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width - 0.5
    const py = (e.clientY - rect.top) / rect.height - 0.5
    tiltX.set(-py * 7)
    tiltY.set(px * 7)
  }

  const handleHeroTiltLeave = () => {
    tiltX.set(0)
    tiltY.set(0)
  }

  // Cursor spotlight on Data Minimization Contract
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
                  style={{ color: 'var(--accent-text)' }}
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

          {/* 2px Violet-to-Lime Scroll Progress Bar */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] origin-left"
            style={{
              scaleX,
              background: 'linear-gradient(90deg, #7D39EB 0%, #C6FF33 100%)',
            }}
          />
        </header>

        <main className="relative z-10 mx-auto w-full max-w-[1280px] flex-1 px-5 sm:px-8 lg:px-12">
          {/* 2. Split Hero + Interactive 3D Constellation + Magnetic 3D Post Card */}
          <section className="relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-12 lg:gap-10">
            <GlobalNetworkCanvas
              variant="hero"
              className="pointer-events-none absolute -inset-x-8 -inset-y-4 z-0 opacity-80"
            />

            {/* Left Copy with Kinetic Masked Headline Reveal */}
            <div className="relative z-10 space-y-6 lg:col-span-6">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0, ease: HERO_EASE }}
                className="font-mono-meta inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold"
                style={{
                  backgroundColor: '#C6FF33',
                  color: '#000000',
                }}
              >
                <span className="h-2 w-2 rounded-full bg-black" aria-hidden="true" />
                Verified students only · Worldwide
              </motion.div>

              <h1 className="font-display text-[36px] font-bold leading-[1.03] tracking-[-0.04em] sm:text-5xl lg:text-[64px] lg:leading-[66px]">
                <span className="block overflow-hidden">
                  <motion.span
                    className="block"
                    initial={{ y: '100%', opacity: 0 }}
                    animate={{ y: '0%', opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.06, ease: HERO_EASE }}
                  >
                    A real conversation
                  </motion.span>
                </span>
                <span className="block overflow-hidden">
                  <motion.span
                    className="block"
                    initial={{ y: '100%', opacity: 0 }}
                    animate={{ y: '0%', opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.13, ease: HERO_EASE }}
                  >
                    for students —
                  </motion.span>
                </span>
                <span className="block overflow-hidden">
                  <motion.span
                    className="block"
                    style={{ color: '#7D39EB' }}
                    initial={{ y: '100%', opacity: 0 }}
                    animate={{ y: '0%', opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.2, ease: HERO_EASE }}
                  >
                    without exposing who you are.
                  </motion.span>
                </span>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.24, ease: HERO_EASE }}
                className="max-w-xl text-base leading-relaxed sm:text-lg"
                style={{ color: 'var(--text-muted)' }}
              >
                Borderless, pseudonymous conversations exclusively for verified college students.
                Verify once with SheerID, pick an{' '}
                <span
                  className="font-mono-meta rounded-md px-1.5 py-0.5 text-sm font-bold"
                  style={{
                    backgroundColor: '#7D39EB',
                    color: '#FFFFFF',
                  }}
                >
                  @handle
                </span>
                , and speak freely with zero campus selection or university exposure.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.3, ease: HERO_EASE }}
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
                  className="hc-btn-violet px-5 py-3 text-sm sm:text-base"
                >
                  <GraduationCap className="h-4 w-4" aria-hidden="true" />
                  Go to CampAssist
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </motion.div>
            </div>

            {/* Right: 3D Tilting Segmented Privacy Post Inspector */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.24, ease: HERO_EASE }}
              className="relative z-10 lg:col-span-6"
              style={{ perspective: 1100 }}
            >
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              >
                <motion.div
                  onMouseMove={handleHeroTiltMove}
                  onMouseLeave={handleHeroTiltLeave}
                  style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
                  className="hc-bento rounded-[24px] p-5 sm:p-6"
                >
                  {/* Privacy Bar + Segmented Live Thread | Inspect Pill Toggle */}
                  <div
                    className="mb-5 flex flex-wrap items-center justify-between gap-2.5 border-b pb-4"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div
                      className="font-mono-meta inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold"
                      style={{
                        backgroundColor: '#C6FF33',
                        color: '#000000',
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
                              color: active ? '#FFFFFF' : 'var(--text-muted)',
                            }}
                          >
                            {active && (
                              <motion.span
                                layoutId="heroPostModePill"
                                transition={{ duration: 0.2, ease: PANEL_EASE }}
                                className="absolute inset-0 rounded-full"
                                style={{ backgroundColor: '#7D39EB' }}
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
                        <div className="flex gap-3.5">
                          <div
                            className="font-mono-meta flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                            style={{ backgroundColor: '#7D39EB', color: '#FFFFFF' }}
                            aria-hidden="true"
                          >
                            QC
                          </div>
                          <div className="min-w-0 flex-1 space-y-2.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="text-[15px] font-semibold">Quiet Compiler</span>
                              <BadgeCheck
                                className="h-4 w-4 shrink-0"
                                style={{ color: '#7D39EB' }}
                                aria-label="Verified student"
                              />
                              <span
                                className="font-mono-meta text-xs font-bold"
                                style={{ color: 'var(--accent-text)' }}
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
                              Anyone else bombing their OS midterm and still somehow landing a
                              systems internship? Asking for my sanity.
                            </p>

                            <div className="flex flex-wrap gap-2">
                              <span
                                className="font-mono-meta rounded-full px-2.5 py-0.5 text-xs font-bold"
                                style={{ backgroundColor: '#7D39EB', color: '#FFFFFF' }}
                              >
                                #Internships
                              </span>
                              <span
                                className="font-mono-meta rounded-full px-2.5 py-0.5 text-xs font-bold"
                                style={{ backgroundColor: '#C6FF33', color: '#000000' }}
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
                              style={{ backgroundColor: '#C6FF33', color: '#000000' }}
                              aria-hidden="true"
                            >
                              MC
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="font-mono-meta text-xs font-bold"
                                  style={{ color: 'var(--accent-text)' }}
                                >
                                  @midnight_calc
                                </span>
                                <BadgeCheck
                                  className="h-3.5 w-3.5 shrink-0"
                                  style={{ color: '#7D39EB' }}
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
                              style={{ backgroundColor: '#7D39EB', color: '#FFFFFF' }}
                              aria-hidden="true"
                            >
                              LC
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="font-mono-meta text-xs font-bold"
                                  style={{ color: 'var(--accent-text)' }}
                                >
                                  @lab_coffee
                                </span>
                                <BadgeCheck
                                  className="h-3.5 w-3.5 shrink-0"
                                  style={{ color: '#7D39EB' }}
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
                                Dropped a study guide in #CSTheory if anyone wants semaphore
                                practice notes.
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
                            style={{ backgroundColor: '#7D39EB', color: '#FFFFFF' }}
                          >
                            GET /v1/posts/8492
                          </span>
                          <span
                            className="font-mono-meta rounded-full px-2.5 py-0.5 text-xs font-bold"
                            style={{ backgroundColor: '#C6FF33', color: '#000000' }}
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
                </motion.div>
              </motion.div>
            </motion.div>
          </section>

          {/* Swiss Kinetic Manifesto Band (Lime on Black high-contrast strip) */}
          <div
            className="hc-marquee-group my-4 overflow-hidden rounded-full border py-2.5"
            style={{
              backgroundColor: '#C6FF33',
              color: '#000000',
              borderColor: '#000000',
            }}
          >
            <div className="hc-marquee-track-left">
              {[...MANIFESTO_TICKER, ...MANIFESTO_TICKER, ...MANIFESTO_TICKER].map((item, idx) => (
                <span
                  key={`${item}-${idx}`}
                  className="font-mono-meta inline-flex shrink-0 items-center gap-4 px-2 text-xs font-bold tracking-wider"
                >
                  <span>{item}</span>
                  <span aria-hidden="true">✦</span>
                </span>
              ))}
            </div>
          </div>

          {/* 3. How Verification Works (#verification) */}
          <motion.section
            id="verification"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.38, ease: HERO_EASE }}
            className="scroll-mt-20 py-16 md:py-24"
          >
            <div className="mb-10 max-w-2xl space-y-3">
              <div
                className="font-mono-meta inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold"
                style={{ backgroundColor: '#C6FF33', color: '#000000' }}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                SheerID verified
              </div>
              <h2 className="font-display text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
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
                        borderColor: selected ? '#7D39EB' : 'var(--border-subtle)',
                      }}
                    >
                      <span
                        className="font-mono-meta flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                        style={
                          selected
                            ? { backgroundColor: '#7D39EB', color: '#FFFFFF' }
                            : { backgroundColor: 'var(--bg-nested)', color: 'var(--text-muted)' }
                        }
                      >
                        {step.num}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-base font-semibold">{step.title}</span>
                          <StepIcon
                            className="h-4 w-4 shrink-0"
                            style={{ color: selected ? '#7D39EB' : 'var(--text-muted)' }}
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
                      <Lock className="h-5 w-5" style={{ color: '#7D39EB' }} aria-hidden="true" />
                      <h3 className="font-display text-xl font-semibold">
                        Confidential Identity Inspector
                      </h3>
                    </div>
                    <span
                      className="font-mono-meta rounded-full px-3 py-1 text-xs font-bold"
                      style={{ backgroundColor: '#C6FF33', color: '#000000' }}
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
                          const badgeStyle =
                            field.tone === 'lime'
                              ? { backgroundColor: '#C6FF33', color: '#000000' }
                              : field.tone === 'violet'
                                ? { backgroundColor: '#7D39EB', color: '#FFFFFF' }
                                : { backgroundColor: 'transparent', color: 'var(--text-muted)' }
                          return (
                            <div
                              key={field.key}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <span style={{ color: 'var(--text-muted)' }}>{field.key}</span>
                              <span
                                className="rounded-full px-2.5 py-0.5 font-bold"
                                style={badgeStyle}
                              >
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

          {/* 4. Global Reach + Interactive 3D Globe + Dual-Row Opposite Marquee (#topics) */}
          <motion.section
            id="topics"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.38, ease: HERO_EASE }}
            className="scroll-mt-20 py-16 md:py-24"
          >
            <div className="hc-bento relative overflow-hidden rounded-[24px] p-6 sm:p-10">
              <div className="mb-8 grid items-center gap-8 lg:grid-cols-12">
                <div className="space-y-2.5 lg:col-span-7">
                  <div className="inline-flex items-center gap-2">
                    <Globe className="h-5 w-5" style={{ color: '#7D39EB' }} aria-hidden="true" />
                    <span
                      className="font-mono-meta text-xs font-bold uppercase tracking-wider"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      Borderless student topics
                    </span>
                  </div>
                  <h2 className="font-display text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
                    All colleges, all countries
                  </h2>
                  <p className="text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    No university walls or institutional silos. Follow topics across every campus
                    worldwide — hover to pause.
                  </p>
                </div>

                {/* Interactive Three.js 3D Orbital Student Globe */}
                <div className="flex justify-center lg:col-span-5 lg:justify-end">
                  <GlobalNetworkCanvas variant="globe" className="h-52 w-52 sm:h-60 sm:w-60" />
                </div>
              </div>

              <div className="hc-marquee-group space-y-3">
                <div className="hc-marquee-mask py-0.5">
                  <div className="hc-marquee-track-left">
                    {[...MARQUEE_ROW_A, ...MARQUEE_ROW_A].map((tag, idx) => {
                      const pillStyle =
                        tag === '#Internships'
                          ? { backgroundColor: '#7D39EB', color: '#FFFFFF', borderColor: '#7D39EB' }
                          : tag === '#CSTheory'
                            ? { backgroundColor: '#C6FF33', color: '#000000', borderColor: '#C6FF33' }
                            : undefined
                      return (
                        <span
                          key={`a-${tag}-${idx}`}
                          className="hc-topic-pill font-mono-meta shrink-0 px-4 py-2 text-sm font-bold"
                          style={pillStyle}
                        >
                          {tag}
                        </span>
                      )
                    })}
                  </div>
                </div>
                <div className="hc-marquee-mask py-0.5">
                  <div className="hc-marquee-track-right">
                    {[...MARQUEE_ROW_B, ...MARQUEE_ROW_B].map((tag, idx) => (
                      <span
                        key={`b-${tag}-${idx}`}
                        className="hc-topic-pill font-mono-meta shrink-0 px-4 py-2 text-sm font-bold"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.section>

          {/* 5. Data Minimization Contract (#privacy) with Cursor Spotlight */}
          <motion.section
            id="privacy"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.38, ease: HERO_EASE }}
            className="scroll-mt-20 py-16 md:py-24"
          >
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl space-y-2">
                <div
                  className="font-mono-meta text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Data minimization contract
                </div>
                <h2 className="font-display text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
                  Clear boundaries on your data
                </h2>
              </div>
              <div className="flex items-center gap-4 text-sm font-semibold">
                <Link
                  to="/privacy"
                  className="hover:underline"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Privacy policy →
                </Link>
                <Link
                  to="/guidelines"
                  className="hover:underline"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Community guidelines →
                </Link>
              </div>
            </div>

            <div
              ref={spotlightRef}
              onMouseMove={handleSpotlightMove}
              onMouseLeave={handleSpotlightLeave}
              className="hc-spotlight-card grid gap-6 md:grid-cols-2"
            >
              {/* NEVER STORED OR SHOWN (Violet accent) */}
              <div className="hc-bento rounded-[24px] p-6 sm:p-8">
                <div
                  className="font-mono-meta mb-5 inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
                  style={{ backgroundColor: '#7D39EB', color: '#FFFFFF' }}
                >
                  Never stored or shown
                </div>
                <ul className="space-y-3.5 text-[15px]">
                  {NEVER_STORED.map((item) => (
                    <li key={item} className="flex items-center gap-3">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: '#7D39EB', color: '#FFFFFF' }}
                        aria-hidden="true"
                      >
                        <X className="h-3.5 w-3.5" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* ALWAYS VISIBLE ON YOUR PROFILE (Lime accent) */}
              <div className="hc-bento rounded-[24px] p-6 sm:p-8">
                <div
                  className="font-mono-meta mb-5 inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
                  style={{ backgroundColor: '#C6FF33', color: '#000000' }}
                >
                  Always visible on your profile
                </div>
                <ul className="space-y-3.5 text-[15px]">
                  {ALWAYS_VISIBLE.map((item) => (
                    <li key={item} className="flex items-center gap-3">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: '#C6FF33', color: '#000000' }}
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

          {/* 6. Closing CTA (Bold Violet Editorial Banner) */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.38, ease: HERO_EASE }}
            className="py-12 md:py-20"
          >
            <div
              className="flex flex-col items-start justify-between gap-6 rounded-[24px] p-8 sm:p-10 md:flex-row md:items-center"
              style={{ backgroundColor: '#7D39EB', color: '#FFFFFF' }}
            >
              <div className="max-w-xl space-y-2">
                <h2 className="font-display text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
                  Ready to join the conversation?
                </h2>
                <p className="text-base leading-relaxed text-white/85">
                  Verify your active student status in under two minutes and claim your pseudonymous{' '}
                  <span
                    className="font-mono-meta rounded px-1.5 py-0.5 text-sm font-bold"
                    style={{ backgroundColor: '#C6FF33', color: '#000000' }}
                  >
                    @handle
                  </span>
                  .
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold transition-transform hover:-translate-y-0.5 active:scale-[0.97] sm:text-base"
                  style={{ backgroundColor: '#C6FF33', color: '#000000' }}
                >
                  Join HayonCampus
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href={CAMPASSIST_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-black/25 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-black/40 sm:text-base"
                >
                  Go to CampAssist
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </motion.section>
        </main>

        {/* 7. Clean 3-Column Footer */}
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
                    className="inline-flex items-center gap-1 font-semibold hover:underline"
                    style={{ color: 'var(--accent-text)' }}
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
