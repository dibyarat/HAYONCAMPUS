import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from 'framer-motion'
import {
  ArrowRight,
  BellRing,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Compass,
  ExternalLink,
  FileText,
  GraduationCap,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'

const CURRENT_YEAR = new Date().getFullYear()
const CAMPASSIST_URL = 'https://www.campassist.me/'
const STUDYOS_URL = 'https://studyos-nu-three.vercel.app/'

const HERO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1]
const PANEL_EASE: [number, number, number, number] = [0.2, 0, 0, 1]

type EngineTab = 'campassist' | 'studyos'
type WalkthroughStage = 'week' | 'vaults' | 'team'

const WALKTHROUGH_STAGES: {
  id: WalkthroughStage
  step: string
  title: string
  summary: string
}[] = [
  {
    id: 'week',
    step: '01',
    title: 'Organize your week',
    summary: 'Sync your section timetable, track live class countdowns, and see room swaps before walking across campus.',
  },
  {
    id: 'vaults',
    step: '02',
    title: 'Learn from verified vaults',
    summary: 'Open peer-reviewed notes, lab repositories, and previous exam papers organized by semester and subject.',
  },
  {
    id: 'team',
    step: '03',
    title: 'Move forward with the right team',
    summary: 'Match with classmates by verified stack skills for hackathons, capstones, and weekend builds.',
  },
]

const TIMETABLE_ROWS = [
  { day: 'Mon', slot: '09:00', subject: 'Data Structures', room: 'CS-302' },
  { day: 'Tue', slot: '10:30', subject: 'Operating Systems', room: 'Lab 4' },
  { day: 'Wed', slot: '11:30', subject: 'DBMS Architecture', room: 'LH-204' },
  { day: 'Thu', slot: '14:00', subject: 'Computer Networks', room: 'CS-108' },
  { day: 'Fri', slot: '15:30', subject: 'Systems Lab', room: 'Lab 2' },
]

const VAULT_FILES = [
  { name: 'Distributed Systems Vault.pdf', meta: '142 pages · Semester 6', rating: '4.9' },
  { name: 'OS Semaphores & Paging.pdf', meta: '68 pages · Midterm pack', rating: '4.8' },
  { name: 'DBMS Normalization Cheat Sheet.pdf', meta: '24 pages · Verified', rating: '5.0' },
]

const FEATURES = [
  {
    icon: CalendarDays,
    title: 'Smart Timetable Matrix',
    desc: 'Section-aware weekly grids that sync automatically with your attendance tracker.',
    accent: 'primary' as const,
  },
  {
    icon: ShieldCheck,
    title: '75% Attendance Safeguard',
    desc: 'Live safe-bunk math and recovery counts so you never slip below threshold.',
    accent: 'tertiary' as const,
  },
  {
    icon: BellRing,
    title: 'Instant Campus Dispatch',
    desc: 'Real-time room swaps, class cancellations, and CR notices in one feed.',
    accent: 'primary' as const,
  },
  {
    icon: BookOpen,
    title: 'Synchronized Notes Vault',
    desc: 'Searchable, peer-rated PDFs and lab codebases shared across your cohort.',
    accent: 'secondary' as const,
  },
  {
    icon: Users,
    title: 'Skill-Based Team Finder',
    desc: 'Fill missing frontend, ML, or backend roles for hackathons and capstones.',
    accent: 'secondary' as const,
  },
  {
    icon: Compass,
    title: 'Hall Seating Locator',
    desc: 'Find your exact exam hall, block, and seat number seconds before reporting time.',
    accent: 'tertiary' as const,
  },
]

export function LandingPage() {
  const [heroTab, setHeroTab] = useState<EngineTab>('campassist')
  const [stage, setStage] = useState<WalkthroughStage>('week')

  // Interactive 75% Attendance Bunk-Guard state (starts at 19/22 = 86.4% Safe)
  const [attended, setAttended] = useState(19)
  const [total, setTotal] = useState(22)
  const [popKey, setPopKey] = useState(0)

  const pct = total > 0 ? (attended / total) * 100 : 100
  const isSafe = pct >= 75
  // Safe skips while staying >= 75%: floor(attended / 0.75 - total)
  const safeSkips = isSafe ? Math.max(0, Math.floor(attended / 0.75 - total)) : 0
  // Lectures needed consecutively to recover to >= 75%: ceil((0.75 * total - attended) / 0.25)
  const needToRecover = isSafe ? 0 : Math.max(1, Math.ceil((0.75 * total - attended) / 0.25))

  const handleAttend = () => {
    setAttended((a) => a + 1)
    setTotal((t) => t + 1)
    setPopKey((k) => k + 1)
  }

  const handleSkip = () => {
    setTotal((t) => t + 1)
    setPopKey((k) => k + 1)
  }

  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001,
  })

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col">
        {/* Sticky Header */}
        <header
          className="hc-glass sticky top-0 z-30 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-12">
            <div className="flex items-center gap-7">
              <BrandMark to="/" />
              <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
                <a
                  href="#platforms"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Platforms
                </a>
                <a
                  href="#ecosystem"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Ecosystem
                </a>
                <a
                  href="#features"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Features
                </a>
                <a
                  href="#about"
                  className="hc-btn-ghost px-3.5 py-1.5 text-sm font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  About
                </a>
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              <a
                href="#platforms"
                className="hc-btn-secondary hidden px-4 py-1.5 text-sm active:scale-[0.98] sm:inline-flex"
              >
                Explore platforms
              </a>
              <Link to="/signup" className="hc-btn-primary px-5 py-1.5 text-sm active:scale-[0.98]">
                Get started
              </Link>
            </div>
          </div>

          {/* 2px Electric Blue scroll progress bar */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] origin-left"
            style={{ scaleX, backgroundColor: 'var(--md-primary)' }}
          />
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 sm:px-8 lg:px-12">
          {/* Split Hero + Live Ecosystem Switcher */}
          <section className="grid items-center gap-12 py-16 md:py-24 lg:grid-cols-12 lg:gap-8">
            {/* Left Hero Column with Staggered Entrance (0 / 70 / 140 / 200ms) */}
            <div className="space-y-6 lg:col-span-6">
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
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: 'var(--md-tertiary)' }}
                  aria-hidden="true"
                />
                HayonCampus OS · CampAssist + StudyOS
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.07, ease: HERO_EASE }}
                className="font-display text-[36px] font-bold leading-[1.06] tracking-[-0.75px] sm:text-5xl lg:text-[64px] lg:leading-[68px] lg:tracking-[-1.5px]"
              >
                Campus life, finally in sync.
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.14, ease: HERO_EASE }}
                className="max-w-xl text-base leading-[26px] sm:text-[18px] sm:leading-[28px]"
                style={{ color: 'var(--text-muted)' }}
              >
                Two purpose-built student engines working as one: live timetables and 75% safe-bunk
                math in <strong style={{ color: 'var(--text-primary)' }}>CampAssist</strong>, paired
                with verified notes vaults and hackathon squads in{' '}
                <strong style={{ color: 'var(--text-primary)' }}>StudyOS</strong>.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.2, ease: HERO_EASE }}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                <a
                  href="#platforms"
                  className="hc-btn-primary px-6 py-3 text-sm active:scale-[0.98] sm:text-base"
                >
                  Explore platforms
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <Link
                  to="/signup"
                  className="hc-btn-secondary px-6 py-3 text-sm active:scale-[0.98] sm:text-base"
                >
                  Join student community
                </Link>
              </motion.div>
            </div>

            {/* Right Hero Column: Live Interactive Ecosystem Switcher */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.2, ease: HERO_EASE }}
              className="lg:col-span-6"
            >
              <div className="hc-bento rounded-[24px] p-5 sm:p-6">
                {/* Segmented Pill Switcher */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="inline-flex rounded-full border p-1 text-xs sm:text-sm"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-nested)',
                    }}
                    role="tablist"
                    aria-label="Preview CampAssist or StudyOS"
                  >
                    {(
                      [
                        { id: 'campassist', label: 'CampAssist' },
                        { id: 'studyos', label: 'StudyOS' },
                      ] as const
                    ).map((tab) => {
                      const active = heroTab === tab.id
                      const activeBg =
                        tab.id === 'campassist' ? 'var(--md-primary)' : 'var(--md-secondary)'
                      const activeFg =
                        tab.id === 'campassist' ? 'var(--md-on-primary)' : 'var(--md-on-secondary)'
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setHeroTab(tab.id)}
                          className="relative cursor-pointer rounded-full px-4 py-1.5 font-semibold transition-colors active:scale-[0.98]"
                          style={{ color: active ? activeFg : 'var(--text-muted)' }}
                        >
                          {active && (
                            <motion.span
                              layoutId="heroEnginePill"
                              transition={{ duration: 0.15, ease: 'easeOut' }}
                              className="absolute inset-0 rounded-full"
                              style={{ backgroundColor: activeBg }}
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      )
                    })}
                  </div>

                  <span
                    className="font-mono-meta text-xs font-bold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {heroTab === 'campassist' ? 'Live simulator' : 'Workspace preview'}
                  </span>
                </div>

                {/* Animated Switcher Panel (280ms, y: 8 -> 0) */}
                <AnimatePresence mode="wait">
                  {heroTab === 'campassist' ? (
                    <motion.div
                      key="campassist-panel"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.28, ease: PANEL_EASE }}
                      className="space-y-3.5"
                    >
                      {/* Next Lecture Card */}
                      <div className="hc-nested-tile flex flex-wrap items-center justify-between gap-3 p-4">
                        <div className="space-y-1">
                          <div
                            className="font-mono-meta inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                            style={{ color: 'var(--md-primary)' }}
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            Next lecture · Starts in 12m
                          </div>
                          <div className="font-display text-base font-semibold">
                            Data Structures &amp; Algorithms
                          </div>
                        </div>
                        <span
                          className="font-mono-meta rounded-full border px-3 py-1 text-xs font-bold"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-surface)',
                          }}
                        >
                          Room 302
                        </span>
                      </div>

                      {/* Interactive 75% Attendance Bunk-Guard Simulator */}
                      <div className="hc-nested-tile space-y-4 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                              75% Attendance Bunk-Guard
                            </div>
                            <div className="mt-1 flex items-baseline gap-2.5">
                              <motion.span
                                key={popKey}
                                initial={{ scale: 1 }}
                                animate={{ scale: [1, 1.06, 1] }}
                                transition={{ duration: 0.22, ease: 'easeOut' }}
                                className="font-mono-meta inline-block text-3xl font-bold"
                                style={{
                                  color: isSafe ? 'var(--text-primary)' : 'var(--md-error)',
                                }}
                              >
                                {pct.toFixed(1)}%
                              </motion.span>
                              <span
                                className="font-mono-meta text-xs"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {attended}/{total} classes
                              </span>
                            </div>
                          </div>

                          {/* Smooth Teal <-> Error status pill */}
                          <span
                            className="font-mono-meta rounded-full px-3 py-1 text-xs font-bold transition-colors duration-200"
                            style={
                              isSafe
                                ? {
                                    backgroundColor: 'var(--md-tertiary-container)',
                                    color: 'var(--md-on-tertiary-container)',
                                  }
                                : {
                                    backgroundColor: 'var(--md-error-container)',
                                    color: 'var(--md-on-error-container)',
                                  }
                            }
                          >
                            {isSafe
                              ? `Safe to skip: ${safeSkips} ${safeSkips === 1 ? 'lecture' : 'lectures'}`
                              : `Warning · Attend next ${needToRecover}`}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={handleAttend}
                            className="hc-btn-primary px-4 py-2 text-xs active:scale-[0.98]"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            Attend
                          </button>
                          <button
                            type="button"
                            onClick={handleSkip}
                            className="hc-btn-secondary px-4 py-2 text-xs active:scale-[0.98]"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            Skip
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAttended(19)
                              setTotal(22)
                              setPopKey((k) => k + 1)
                            }}
                            className="hc-btn-ghost ml-auto px-3 py-1.5 text-xs"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            Reset
                          </button>
                        </div>
                      </div>

                      {/* Instant Room-Swap Dispatch Bar */}
                      <div
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--color-btn-primary-soft)',
                        }}
                      >
                        <div className="flex items-center gap-2 font-semibold">
                          <MapPin
                            className="h-4 w-4 shrink-0"
                            style={{ color: 'var(--md-primary)' }}
                            aria-hidden="true"
                          />
                          <span>Room swapped:</span>
                          <span className="font-mono-meta font-bold">CS-302 → Lab 4</span>
                        </div>
                        <span className="font-mono-meta" style={{ color: 'var(--text-muted)' }}>
                          CR Dispatch · 2m ago
                        </span>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="studyos-panel"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.28, ease: PANEL_EASE }}
                      className="space-y-3.5"
                    >
                      {/* Cloud Sync Active Bar */}
                      <div className="flex items-center justify-between">
                        <span
                          className="font-mono-meta inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--md-tertiary-container)',
                            color: 'var(--md-on-tertiary-container)',
                          }}
                        >
                          <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                          Cloud Sync Active
                        </span>
                        <span className="font-mono-meta text-xs" style={{ color: 'var(--text-muted)' }}>
                          Semester 6 · CSE
                        </span>
                      </div>

                      {/* Distributed Systems Vault.pdf Card */}
                      <div className="hc-nested-tile flex items-center justify-between gap-3 p-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                            style={{
                              backgroundColor: 'var(--md-secondary-container)',
                              color: 'var(--md-on-secondary-container)',
                            }}
                          >
                            <FileText className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">
                              Distributed Systems Vault.pdf
                            </div>
                            <div className="font-mono-meta text-xs" style={{ color: 'var(--text-muted)' }}>
                              Verified peer notes · 142 pages
                            </div>
                          </div>
                        </div>
                        <span
                          className="font-mono-meta inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--md-secondary)',
                          }}
                        >
                          <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          4.9
                        </span>
                      </div>

                      {/* Hackathon Squad Card (3/4 Filled) */}
                      <div className="hc-nested-tile space-y-3 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold">Hackathon Squad</div>
                            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                              AI Campus Navigator · Smart India Hackathon
                            </div>
                          </div>
                          <span
                            className="font-mono-meta rounded-full px-3 py-1 text-xs font-bold"
                            style={{
                              backgroundColor: 'var(--md-tertiary-container)',
                              color: 'var(--md-on-tertiary-container)',
                            }}
                          >
                            3/4 Filled
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="flex items-center -space-x-2">
                            {['AK', 'SR', 'DN'].map((init) => (
                              <span
                                key={init}
                                className="font-mono-meta flex h-8 w-8 items-center justify-center rounded-full border-2 text-[11px] font-bold"
                                style={{
                                  borderColor: 'var(--bg-nested)',
                                  backgroundColor: 'var(--md-primary)',
                                  color: 'var(--md-on-primary)',
                                }}
                              >
                                {init}
                              </span>
                            ))}
                          </div>
                          <span
                            className="font-mono-meta rounded-full px-3 py-1 text-xs font-bold"
                            style={{
                              backgroundColor: 'var(--md-secondary-container)',
                              color: 'var(--md-on-secondary-container)',
                            }}
                          >
                            +1 Need React / Node
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </section>

          {/* Two Dedicated Engines (#platforms) */}
          <motion.section
            id="platforms"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.35, ease: PANEL_EASE }}
            className="scroll-mt-20 py-16 md:py-24"
          >
            <div className="mb-10 max-w-2xl space-y-2.5">
              <div
                className="font-mono-meta text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--md-primary)' }}
              >
                Two dedicated engines
              </div>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.5px] sm:text-4xl">
                Built for daily campus rhythm and deep academic work
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {/* CampAssist Card (Electric Blue) */}
              <div className="hc-bento hc-bento-lift flex flex-col justify-between rounded-[24px] p-7 sm:p-8">
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="font-mono-meta inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--color-btn-primary-soft)',
                        color: 'var(--md-primary)',
                      }}
                    >
                      <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                      Daily companion
                    </span>
                    <span
                      className="font-mono-meta text-xs font-bold"
                      style={{ color: 'var(--md-tertiary)' }}
                    >
                      86.4% Safe
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-2xl font-semibold tracking-[-0.25px]">
                      CampAssist
                    </h3>
                    <p className="mt-2 text-[15px] leading-[22px]" style={{ color: 'var(--text-muted)' }}>
                      Your real-time campus dashboard for synced timetables, 75% attendance math,
                      exam halls, and CR dispatch alerts.
                    </p>
                  </div>

                  <ul className="space-y-2.5 text-sm">
                    {[
                      'Auto-synced timetable & attendance subject list',
                      'Live safe-bunk calculator with recovery counts',
                      'Instant room-swap & cancellation dispatches',
                      'Unified exam schedule & seat locator',
                    ].map((item) => (
                      <li key={item} className="flex items-center gap-2.5">
                        <CheckCircle2
                          className="h-4 w-4 shrink-0"
                          style={{ color: 'var(--md-primary)' }}
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <a
                    href={CAMPASSIST_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hc-btn-primary px-6 py-2.5 text-sm active:scale-[0.98]"
                  >
                    Explore CampAssist
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* StudyOS Card (Vibrant Pink) */}
              <div className="hc-bento hc-bento-lift flex flex-col justify-between rounded-[24px] p-7 sm:p-8">
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="font-mono-meta inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold"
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
                      4.9 ★ Vaults
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-2xl font-semibold tracking-[-0.25px]">
                      StudyOS
                    </h3>
                    <p className="mt-2 text-[15px] leading-[22px]" style={{ color: 'var(--text-muted)' }}>
                      A collaborative workspace for peer-verified study vaults, lab repositories,
                      and skill-matched hackathon squads.
                    </p>
                  </div>

                  <ul className="space-y-2.5 text-sm">
                    {[
                      'Verified PDF study vaults ranked by classmates',
                      'Virtual study classes & subject discussion rooms',
                      'Skill-based hackathon & capstone team finder',
                      'Projects & lab repository with contribution scores',
                    ].map((item) => (
                      <li key={item} className="flex items-center gap-2.5">
                        <CheckCircle2
                          className="h-4 w-4 shrink-0"
                          style={{ color: 'var(--md-secondary)' }}
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <a
                    href={STUDYOS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 active:scale-[0.98]"
                    style={{
                      backgroundColor: 'var(--md-secondary)',
                      color: 'var(--md-on-secondary)',
                    }}
                  >
                    Open StudyOS
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Interactive 3-Stage Semester Walkthrough (#ecosystem) */}
          <motion.section
            id="ecosystem"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.35, ease: PANEL_EASE }}
            className="scroll-mt-20 py-16 md:py-24"
          >
            <div className="mb-10 max-w-2xl space-y-2.5">
              <div
                className="font-mono-meta text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--md-tertiary)' }}
              >
                Semester walkthrough
              </div>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.5px] sm:text-4xl">
                See how your week connects from Monday morning to demo day
              </h2>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-12">
              {/* Stage Selector Buttons (5 cols) */}
              <div className="space-y-3 lg:col-span-5" role="tablist" aria-label="Semester stages">
                {WALKTHROUGH_STAGES.map((item) => {
                  const active = stage === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStage(item.id)}
                      className="hc-bento w-full cursor-pointer rounded-[20px] p-5 text-left transition-all active:scale-[0.99]"
                      style={{
                        borderColor: active ? 'var(--md-primary)' : 'var(--border-subtle)',
                        backgroundColor: active ? 'var(--bg-surface)' : 'var(--bg-nested)',
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="font-mono-meta rounded-full px-2.5 py-0.5 text-xs font-bold"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--md-primary)',
                                  color: 'var(--md-on-primary)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-surface)',
                                  color: 'var(--text-muted)',
                                }
                          }
                        >
                          {item.step}
                        </span>
                        <span className="font-display text-lg font-semibold">{item.title}</span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {item.summary}
                      </p>
                    </button>
                  )
                })}
              </div>

              {/* Live Inspector Panel (7 cols) */}
              <div className="hc-bento rounded-[24px] p-6 sm:p-7 lg:col-span-7">
                <AnimatePresence mode="wait">
                  {stage === 'week' && (
                    <motion.div
                      key="stage-week"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.28, ease: PANEL_EASE }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-semibold">
                          5-Day Timetable Matrix
                        </span>
                        <span
                          className="font-mono-meta rounded-full px-3 py-1 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--md-tertiary-container)',
                            color: 'var(--md-on-tertiary-container)',
                          }}
                        >
                          Attendance synced
                        </span>
                      </div>

                      <div className="space-y-2">
                        {TIMETABLE_ROWS.map((r) => (
                          <div
                            key={r.day}
                            className="hc-nested-tile flex items-center justify-between gap-3 px-4 py-3 text-sm"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className="font-mono-meta w-10 text-xs font-bold"
                                style={{ color: 'var(--md-primary)' }}
                              >
                                {r.day}
                              </span>
                              <span className="font-mono-meta text-xs" style={{ color: 'var(--text-muted)' }}>
                                {r.slot}
                              </span>
                              <span className="font-medium">{r.subject}</span>
                            </div>
                            <span
                              className="font-mono-meta rounded-full border px-2.5 py-0.5 text-xs font-bold"
                              style={{
                                borderColor: 'var(--border-subtle)',
                                backgroundColor: 'var(--bg-surface)',
                              }}
                            >
                              {r.room}
                            </span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {stage === 'vaults' && (
                    <motion.div
                      key="stage-vaults"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.28, ease: PANEL_EASE }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-semibold">
                          Verified Academic Vaults
                        </span>
                        <span
                          className="font-mono-meta rounded-full px-3 py-1 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--md-secondary-container)',
                            color: 'var(--md-on-secondary-container)',
                          }}
                        >
                          StudyOS Vault
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {VAULT_FILES.map((file) => (
                          <div
                            key={file.name}
                            className="hc-nested-tile flex items-center justify-between gap-3 p-4"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <FileText
                                className="h-5 w-5 shrink-0"
                                style={{ color: 'var(--md-secondary)' }}
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <div className="truncate text-sm font-semibold">{file.name}</div>
                                <div
                                  className="font-mono-meta text-xs"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  {file.meta}
                                </div>
                              </div>
                            </div>
                            <span
                              className="font-mono-meta inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--md-secondary)',
                              }}
                            >
                              <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              {file.rating}
                            </span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {stage === 'team' && (
                    <motion.div
                      key="stage-team"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.28, ease: PANEL_EASE }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-semibold">
                          Capstone &amp; Hackathon Squads
                        </span>
                        <span
                          className="font-mono-meta rounded-full px-3 py-1 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--md-tertiary-container)',
                            color: 'var(--md-on-tertiary-container)',
                          }}
                        >
                          3/4 Filled
                        </span>
                      </div>

                      <div className="hc-nested-tile space-y-4 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-display text-base font-semibold">
                              Campus Transit Predictor
                            </div>
                            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                              Looking for 1 full-stack developer for weekend finals build
                            </div>
                          </div>
                          <span
                            className="font-mono-meta rounded-full px-3 py-1 text-xs font-bold"
                            style={{
                              backgroundColor: 'var(--md-secondary-container)',
                              color: 'var(--md-on-secondary-container)',
                            }}
                          >
                            +1 Need React / Node
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {['TypeScript', 'PostgreSQL', 'Python ML', 'Figma'].map((skill) => (
                            <span
                              key={skill}
                              className="font-mono-meta rounded-full border px-3 py-1 text-xs font-bold"
                              style={{
                                borderColor: 'var(--border-subtle)',
                                backgroundColor: 'var(--bg-surface)',
                              }}
                            >
                              {skill}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <span
                            className="font-mono-meta inline-flex items-center gap-1.5 text-xs font-bold"
                            style={{ color: 'var(--md-tertiary)' }}
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Verified student profiles
                          </span>
                          <a
                            href={STUDYOS_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hc-btn-primary px-4 py-1.5 text-xs active:scale-[0.98]"
                          >
                            Open StudyOS
                          </a>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.section>

          {/* 6-Tile Features Bento (#features) */}
          <motion.section
            id="features"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.35, ease: PANEL_EASE }}
            className="scroll-mt-20 py-16 md:py-24"
          >
            <div className="mb-10 max-w-2xl space-y-2.5">
              <div
                className="font-mono-meta text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--md-secondary)' }}
              >
                Feature explorer
              </div>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.5px] sm:text-4xl">
                Every campus utility in one clean interface
              </h2>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = f.icon
                const iconBg =
                  f.accent === 'primary'
                    ? 'var(--color-btn-primary-soft)'
                    : f.accent === 'secondary'
                      ? 'var(--md-secondary-container)'
                      : 'var(--md-tertiary-container)'
                const iconColor =
                  f.accent === 'primary'
                    ? 'var(--md-primary)'
                    : f.accent === 'secondary'
                      ? 'var(--md-on-secondary-container)'
                      : 'var(--md-on-tertiary-container)'
                return (
                  <div
                    key={f.title}
                    className="hc-bento hc-bento-lift rounded-[20px] p-6"
                  >
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl"
                      style={{ backgroundColor: iconBg, color: iconColor }}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-display mt-5 text-lg font-semibold">{f.title}</h3>
                    <p
                      className="mt-2 text-[15px] leading-[22px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {f.desc}
                    </p>
                  </div>
                )
              })}
            </div>
          </motion.section>

          {/* Editorial About CTA (#about) */}
          <motion.section
            id="about"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.35, ease: PANEL_EASE }}
            className="scroll-mt-20 py-16 md:py-24"
          >
            <div className="hc-bento rounded-[24px] px-6 py-12 text-center sm:px-12 sm:py-16">
              <div
                className="font-mono-meta mx-auto inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--bg-nested)',
                  color: 'var(--text-muted)',
                }}
              >
                Student-built · Cross-campus
              </div>
              <h2 className="font-display mx-auto mt-5 max-w-2xl text-3xl font-bold tracking-[-1px] sm:text-5xl">
                Education shouldn’t feel fragmented.
              </h2>
              <p
                className="mx-auto mt-4 max-w-xl text-base leading-relaxed sm:text-lg"
                style={{ color: 'var(--text-muted)' }}
              >
                Whether you’re checking safe-bunk math before an 8 AM lecture, sharing lab notes, or
                joining verified student discussions — HayonCampus brings it all together.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/signup"
                  className="hc-btn-primary px-6 py-3 text-sm active:scale-[0.98] sm:text-base"
                >
                  Get started free
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href={CAMPASSIST_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hc-btn-secondary px-6 py-3 text-sm active:scale-[0.98] sm:text-base"
                >
                  Explore CampAssist
                </a>
                <a
                  href={STUDYOS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hc-btn-secondary px-6 py-3 text-sm active:scale-[0.98] sm:text-base"
                >
                  Open StudyOS
                </a>
              </div>
            </div>
          </motion.section>
        </main>

        {/* Clean 3-Column Footer */}
        <footer
          className="mt-8 border-t py-12"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="mx-auto grid max-w-[1280px] gap-8 px-5 sm:px-8 md:grid-cols-3 lg:px-12">
            <div className="space-y-3">
              <BrandMark to="/" />
              <p className="max-w-xs text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                The unified academic OS and verified student community connecting campuses
                worldwide.
              </p>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                © {CURRENT_YEAR} HayonCampus. All rights reserved.
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="font-display font-semibold">Platforms</div>
              <ul className="space-y-2" style={{ color: 'var(--text-muted)' }}>
                <li>
                  <a
                    href={CAMPASSIST_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:underline"
                  >
                    CampAssist
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a
                    href={STUDYOS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:underline"
                  >
                    StudyOS
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <Link to="/login" className="hover:underline">
                    HayonCampus Community
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 text-sm">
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
