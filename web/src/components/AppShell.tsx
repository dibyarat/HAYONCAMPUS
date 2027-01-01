import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Bell,
  Compass,
  Feather,
  Home,
  Mail,
  Search,
  Settings,
  ShieldAlert,
  User,
} from 'lucide-react'
import { Avatar } from './Avatar.tsx'
import { BrandMark } from './BrandMark.tsx'
import { Composer } from './Composer.tsx'
import { Modal } from './Modal.tsx'
import { ReportModal, type ReportTarget } from './ReportModal.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'
import { UserRow } from './UserRow.tsx'
import { AppModalsContext, type ComposeMode } from './appModalsContext.ts'
import { api } from '../lib/api.ts'
import { useMe } from '../lib/auth.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useRealtime } from '../lib/realtime.ts'

const CURRENT_YEAR = new Date().getFullYear()

export function AppShell({ children }: { children: ReactNode }) {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const [composeMode, setComposeMode] = useState<ComposeMode | null>(null)
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null)
  const [searchInput, setSearchInput] = useState('')

  // Single realtime WebSocket for verified app session
  useRealtime(Boolean(me))

  const { data: unreadNotif } = useQuery({
    queryKey: queryKeys.unreadNotifications,
    queryFn: api.getUnreadNotificationsCount,
    enabled: Boolean(me),
    staleTime: 30_000,
  })

  const { data: unreadMsg } = useQuery({
    queryKey: queryKeys.unreadMessages,
    queryFn: api.getUnreadMessagesCount,
    enabled: Boolean(me),
    staleTime: 30_000,
  })

  const { data: trending } = useQuery({
    queryKey: queryKeys.trending,
    queryFn: api.getTrending,
    enabled: Boolean(me),
    staleTime: 60_000,
  })

  const { data: suggestions } = useQuery({
    queryKey: queryKeys.suggestions,
    queryFn: api.getSuggestions,
    enabled: Boolean(me),
    staleTime: 120_000,
  })

  const openCompose = useCallback((mode: ComposeMode = { kind: 'new' }) => {
    setComposeMode(mode)
  }, [])

  const openReport = useCallback((target: ReportTarget) => {
    setReportTarget(target)
  }, [])

  const modalsValue = useMemo(() => ({ openCompose, openReport }), [openCompose, openReport])

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const q = searchInput.trim()
    if (!q) return
    navigate(`/explore?q=${encodeURIComponent(q)}`)
  }

  const isMod = me?.role === 'moderator' || me?.role === 'admin'
  const notifCount = unreadNotif?.count ?? 0
  const msgCount = unreadMsg?.count ?? 0
  const profilePath = me ? `/${encodeURIComponent(me.handle)}` : '/home'

  const navItems = [
    { to: '/home', label: 'Home', icon: Home, badge: 0 },
    { to: '/explore', label: 'Explore', icon: Compass, badge: 0 },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: notifCount },
    { to: '/messages', label: 'Messages', icon: Mail, badge: msgCount },
    { to: profilePath, label: 'Profile', icon: User, badge: 0 },
    { to: '/settings', label: 'Settings', icon: Settings, badge: 0 },
    ...(isMod ? [{ to: '/moderation', label: 'Moderation', icon: ShieldAlert, badge: 0 }] : []),
  ]

  return (
    <AppModalsContext.Provider value={modalsValue}>
      <div className="hc-dot-grid min-h-screen">
        <div className="mx-auto flex min-h-screen max-w-[1260px] justify-center">
          {/* Left Navigation Sidebar (md+ with labels where space allows) */}
          <aside className="sticky top-0 hidden h-screen w-[208px] shrink-0 flex-col justify-between px-3 py-4 md:flex xl:w-[244px] xl:px-4">
            <div className="space-y-4">
              <div className="px-1.5">
                <BrandMark to="/home" />
              </div>

              <nav aria-label="Primary" className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded px-3 py-2.5 text-[15px] transition-colors ${
                          isActive ? 'hc-nav-active font-bold' : 'font-medium hc-hover'
                        }`
                      }
                      style={({ isActive }) => ({
                        color: isActive ? '#FFFFFF' : 'var(--text-primary)',
                      })}
                    >
                      {({ isActive }) => (
                        <>
                          <span className="relative shrink-0">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                            {item.badge > 0 && (
                              <span
                                className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded px-1 font-mono-meta text-[10px] font-bold"
                                style={{
                                  backgroundColor: isActive ? '#C6FF33' : 'var(--color-btn-primary)',
                                  color: isActive ? '#111019' : 'var(--color-btn-primary-text)',
                                }}
                              >
                                {item.badge > 99 ? '99+' : item.badge}
                              </span>
                            )}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </nav>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => openCompose({ kind: 'new' })}
                  className="hc-btn-primary hc-shadow-sm w-full py-2.5 text-sm font-bold tracking-tight"
                  aria-label="Create new post"
                >
                  <Feather className="h-4 w-4" aria-hidden="true" />
                  <span>New post</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--color-border)' }}>
              <ThemeToggle showLabel className="w-full justify-start" />
              {me && (
                <Link
                  to={profilePath}
                  className="flex items-center gap-2.5 rounded border p-2 hc-hover"
                  style={{
                    borderColor: 'var(--color-border)',
                    backgroundColor: 'var(--color-card)',
                  }}
                >
                  <Avatar src={me.avatarUrl} name={me.displayName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{me.displayName}</div>
                    <div className="font-mono-meta truncate text-xs" style={{ color: 'var(--color-muted)' }}>
                      @{me.handle}
                    </div>
                  </div>
                </Link>
              )}
            </div>
          </aside>

          {/* Center Main Column */}
          <main
            className="min-h-screen w-full max-w-[640px] flex-1 pb-24 md:border-x md:pb-8"
            style={{
              borderColor: 'var(--color-border)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            {children}
          </main>

          {/* Right Noticeboard Sidebar (lg+) */}
          <aside className="sticky top-0 hidden h-screen w-[300px] shrink-0 space-y-4 overflow-y-auto px-4 py-4 lg:block xl:w-[320px]">
            <search>
              <form onSubmit={handleSearch} className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--color-muted)' }}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search posts, @handles, #tags"
                  aria-label="Search HayonCampus"
                  className="hc-input pl-9 text-sm"
                />
              </form>
            </search>

            {/* Campus Conversations (real trending hashtags) */}
            <section className="hc-card hc-shadow-sm p-4">
              <h2 className="hc-section-label mb-3">Campus conversations</h2>
              {trending && trending.length > 0 ? (
                <ul className="space-y-1.5">
                  {trending.slice(0, 6).map((t) => (
                    <li key={t.tag}>
                      <Link
                        to={`/hashtag/${encodeURIComponent(t.tag)}`}
                        className="flex items-center justify-between gap-2 rounded px-2 py-1.5 hc-hover"
                      >
                        <span
                          className="font-mono-meta truncate text-sm font-bold"
                          style={{ color: 'var(--color-link)' }}
                        >
                          #{t.tag}
                        </span>
                        <span
                          className="font-mono-meta shrink-0 text-xs"
                          style={{ color: 'var(--color-muted)' }}
                        >
                          {t.postCount} {t.postCount === 1 ? 'post' : 'posts'}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                  No active #tags yet. Add a hashtag to your post to start a campus topic.
                </p>
              )}
            </section>

            {/* Verified Students (only shown when real suggestions exist) */}
            {suggestions && suggestions.length > 0 && (
              <section className="hc-card hc-shadow-sm p-4">
                <h2 className="hc-section-label mb-2.5">Students to follow</h2>
                <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                  {suggestions.map((u) => (
                    <UserRow key={u.id} user={u} compact />
                  ))}
                </div>
              </section>
            )}

            <footer
              className="flex flex-wrap gap-x-3 gap-y-1 px-1 text-xs"
              style={{ color: 'var(--color-muted)' }}
            >
              <Link to="/privacy" className="hover:underline">
                Privacy
              </Link>
              <Link to="/terms" className="hover:underline">
                Terms
              </Link>
              <Link to="/guidelines" className="hover:underline">
                Guidelines
              </Link>
              <span>© {CURRENT_YEAR} HayonCampus</span>
            </footer>
          </aside>
        </div>
      </div>

      {/* Mobile Floating Compose Button */}
      <button
        type="button"
        onClick={() => openCompose({ kind: 'new' })}
        aria-label="Create new post"
        className="hc-btn-primary hc-shadow-sm fixed bottom-20 right-4 z-30 h-12 w-12 p-0 md:hidden"
      >
        <Feather className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="hc-glass fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t px-2 py-2 md:hidden"
        style={{ borderColor: 'var(--color-border)' }}
      >
        {[
          { to: '/home', label: 'Home', icon: Home, badge: 0 },
          { to: '/explore', label: 'Explore', icon: Compass, badge: 0 },
          { to: '/notifications', label: 'Notifications', icon: Bell, badge: notifCount },
          { to: '/messages', label: 'Messages', icon: Mail, badge: msgCount },
          { to: profilePath, label: 'Profile', icon: User, badge: 0 },
          ...(isMod ? [{ to: '/moderation', label: 'Moderation', icon: ShieldAlert, badge: 0 }] : []),
        ].map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              aria-label={item.label}
              className={({ isActive }) =>
                `relative flex h-11 w-11 items-center justify-center rounded transition-colors ${
                  isActive ? 'hc-nav-active' : 'hc-hover'
                }`
              }
              style={({ isActive }) => ({
                color: isActive ? '#FFFFFF' : 'var(--text-muted)',
              })}
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {item.badge > 0 && (
                    <span
                      className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded px-1 font-mono-meta text-[10px] font-bold"
                      style={{
                        backgroundColor: isActive ? '#C6FF33' : 'var(--color-btn-primary)',
                        color: isActive ? '#111019' : 'var(--color-btn-primary-text)',
                      }}
                    >
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      {/* Global Compose / Reply / Quote Modal */}
      <Modal
        open={Boolean(composeMode)}
        onClose={() => setComposeMode(null)}
        title={
          composeMode?.kind === 'reply'
            ? 'Reply'
            : composeMode?.kind === 'quote'
              ? 'Quote post'
              : 'New post'
        }
      >
        {composeMode && (
          <Composer
            replyTo={composeMode.kind === 'reply' ? composeMode.post : undefined}
            quoteOf={composeMode.kind === 'quote' ? composeMode.post : undefined}
            onPosted={() => setComposeMode(null)}
          />
        )}
      </Modal>

      {/* Global Report Modal */}
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </AppModalsContext.Provider>
  )
}
