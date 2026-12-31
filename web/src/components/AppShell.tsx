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
      <div className="mx-auto flex min-h-screen max-w-[1260px] justify-center">
        {/* Left Navigation Sidebar (md+) */}
        <aside className="sticky top-0 hidden h-screen w-[72px] shrink-0 flex-col justify-between px-2 py-4 md:flex xl:w-[250px] xl:px-4">
          <div className="space-y-3">
            <div className="px-2">
              <div className="hidden xl:block">
                <BrandMark to="/home" />
              </div>
              <div className="xl:hidden">
                <BrandMark to="/home" showText={false} />
              </div>
            </div>

            <nav aria-label="Primary" className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className="flex items-center justify-center gap-3.5 rounded-lg px-3 py-2.5 text-[15px] font-medium hc-hover xl:justify-start"
                    style={({ isActive }) => ({
                      color: isActive ? 'var(--accent-text)' : 'var(--text-primary)',
                      backgroundColor: isActive ? 'var(--color-btn-primary-soft)' : undefined,
                      fontWeight: isActive ? 700 : 500,
                    })}
                  >
                    <span className="relative">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      {item.badge > 0 && (
                        <span
                          className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold"
                          style={{
                            backgroundColor: 'var(--color-btn-primary)',
                            color: 'var(--color-btn-primary-text)',
                          }}
                        >
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}
                    </span>
                    <span className="hidden xl:inline">{item.label}</span>
                  </NavLink>
                )
              })}
            </nav>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => openCompose({ kind: 'new' })}
                className="hc-btn-primary w-full py-2.5 text-sm"
                aria-label="Create new post"
              >
                <Feather className="h-4 w-4 xl:hidden" />
                <span className="hidden xl:inline">Post</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-center xl:justify-start">
              <ThemeToggle showLabel className="xl:w-full xl:justify-start" />
            </div>
            {me && (
              <Link
                to={profilePath}
                className="flex items-center justify-center gap-2.5 rounded-full p-2 hc-hover xl:justify-start"
              >
                <Avatar src={me.avatarUrl} name={me.displayName} size="sm" />
                <div className="hidden min-w-0 flex-1 xl:block">
                  <div className="truncate text-sm font-semibold">{me.displayName}</div>
                  <div className="truncate text-xs" style={{ color: 'var(--color-muted)' }}>
                    @{me.handle}
                  </div>
                </div>
              </Link>
            )}
          </div>
        </aside>

        {/* Center Main Column */}
        <main
          className="min-h-screen w-full max-w-[600px] flex-1 border-x pb-20 md:pb-6"
          style={{ borderColor: 'var(--color-border)' }}
        >
          {children}
        </main>

        {/* Right Sidebar (lg+) */}
        <aside className="sticky top-0 hidden h-screen w-[320px] shrink-0 space-y-4 overflow-y-auto px-4 py-4 lg:block">
          <search>
            <form onSubmit={handleSearch} className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--color-muted)' }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search posts, @handles, #tags"
                aria-label="Search HayonCampus"
                className="hc-input rounded-full pl-10 text-sm"
              />
            </form>
          </search>

          {/* Trending */}
          <section className="hc-card rounded-2xl p-4">
            <h2 className="mb-3 text-base font-bold">Trending</h2>
            {trending && trending.length > 0 ? (
              <ul className="space-y-2.5">
                {trending.slice(0, 6).map((t) => (
                  <li key={t.tag}>
                    <Link
                      to={`/hashtag/${encodeURIComponent(t.tag)}`}
                      className="block rounded-lg px-2 py-1 hc-hover"
                    >
                      <div className="text-sm font-semibold" style={{ color: 'var(--color-link)' }}>
                        #{t.tag}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
                        {t.postCount} post{t.postCount === 1 ? '' : 's'}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                No trending tags yet.
              </p>
            )}
          </section>

          {/* Who to follow */}
          <section className="hc-card rounded-2xl p-4">
            <h2 className="mb-2 text-base font-bold">Who to follow</h2>
            {suggestions && suggestions.length > 0 ? (
              <div>
                {suggestions.map((u) => (
                  <UserRow key={u.id} user={u} compact />
                ))}
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                No suggestions right now.
              </p>
            )}
          </section>

          <footer className="flex flex-wrap gap-x-3 gap-y-1 px-2 text-xs" style={{ color: 'var(--color-muted)' }}>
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

      {/* Mobile Floating Compose Button */}
      <button
        type="button"
        onClick={() => openCompose({ kind: 'new' })}
        aria-label="New post"
        className="hc-btn-primary fixed bottom-20 right-4 z-30 h-12 w-12 rounded-lg p-0 shadow-lg md:hidden"
      >
        <Feather className="h-5 w-5" />
      </button>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="hc-glass fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t py-2 md:hidden"
        style={{ borderColor: 'var(--color-border)' }}
      >
        {[
          { to: '/home', label: 'Home', icon: Home, badge: 0 },
          { to: '/explore', label: 'Explore', icon: Compass, badge: 0 },
          { to: '/notifications', label: 'Notifications', icon: Bell, badge: notifCount },
          { to: '/messages', label: 'Messages', icon: Mail, badge: msgCount },
          { to: profilePath, label: 'Profile', icon: User, badge: 0 },
        ].map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              aria-label={item.label}
              className="relative rounded-full p-2"
              style={({ isActive }) => ({
                color: isActive ? 'var(--accent-text)' : 'var(--text-muted)',
              })}
            >
              <Icon className="h-5 w-5" />
              {item.badge > 0 && (
                <span
                  className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--color-btn-primary)',
                    color: 'var(--color-btn-primary-text)',
                  }}
                >
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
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
