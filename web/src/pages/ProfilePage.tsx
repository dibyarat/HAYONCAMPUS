import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Ban,
  Calendar,
  Flag,
  Loader2,
  Mail,
  MoreHorizontal,
  VolumeX,
} from 'lucide-react'
import { Avatar } from '../components/Avatar.tsx'
import { InfiniteList } from '../components/InfiniteList.tsx'
import { PostCard } from '../components/PostCard.tsx'
import { VerifiedBadge } from '../components/VerifiedBadge.tsx'
import { useAppModals } from '../components/appModalsContext.ts'
import { api, getErrorMessage } from '../lib/api.ts'
import { formatCount, formatJoinedDate } from '../lib/format.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'

type ProfileTab = 'posts' | 'replies' | 'likes'

export function ProfilePage() {
  const { handle: rawHandle = '' } = useParams()
  const handle = rawHandle.replace(/^@/, '')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const { openReport } = useAppModals()

  const [tabState, setTabState] = useState<{ handle: string; tab: ProfileTab }>({
    handle,
    tab: 'posts',
  })
  const tab: ProfileTab = tabState.handle === handle ? tabState.tab : 'posts'
  const setTab = (next: ProfileTab) => setTabState({ handle, tab: next })
  const [menuOpen, setMenuOpen] = useState(false)
  const [followBusy, setFollowBusy] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [menuOpen])

  const userQuery = useQuery({
    queryKey: queryKeys.user(handle),
    queryFn: () => api.getUser(handle),
    enabled: Boolean(handle),
  })

  const user = userQuery.data

  const postsQuery = useInfiniteQuery({
    queryKey: queryKeys.userPosts(handle),
    queryFn: ({ pageParam }) => api.getUserPosts(handle, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: Boolean(user) && tab === 'posts',
  })

  const repliesQuery = useInfiniteQuery({
    queryKey: queryKeys.userReplies(handle),
    queryFn: ({ pageParam }) => api.getUserReplies(handle, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: Boolean(user) && tab === 'replies',
  })

  const likesQuery = useInfiniteQuery({
    queryKey: queryKeys.myLikes,
    queryFn: ({ pageParam }) => api.getMyLikes(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: Boolean(user?.isSelf) && tab === 'likes',
  })

  const activeQuery = tab === 'posts' ? postsQuery : tab === 'replies' ? repliesQuery : likesQuery
  const items = activeQuery.data?.pages.flatMap((p) => p.items) ?? []

  const handleToggleFollow = async () => {
    if (!user || followBusy) return
    setFollowBusy(true)
    try {
      const res = user.isFollowing
        ? await api.unfollowUser(user.handle)
        : await api.followUser(user.handle)
      queryClient.setQueryData(queryKeys.user(handle), {
        ...user,
        isFollowing: res.isFollowing,
        followersCount: res.followersCount,
      })
      void queryClient.invalidateQueries({ queryKey: queryKeys.feedHome })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update follow status.'))
    } finally {
      setFollowBusy(false)
    }
  }

  const handleMessage = async () => {
    if (!user) return
    try {
      const conv = await api.createOrGetConversation(user.handle)
      navigate(`/messages/${conv.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not open direct message.'))
    }
  }

  const handleToggleMute = async () => {
    if (!user) return
    setMenuOpen(false)
    try {
      const res = user.isMuted ? await api.unmuteUser(user.handle) : await api.muteUser(user.handle)
      queryClient.setQueryData(queryKeys.user(handle), { ...user, isMuted: res.isMuted })
      toast.success(res.isMuted ? `Muted @${user.handle}` : `Unmuted @${user.handle}`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update mute status.'))
    }
  }

  const handleToggleBlock = async () => {
    if (!user) return
    setMenuOpen(false)
    if (
      !user.isBlocked &&
      !window.confirm(`Block @${user.handle}? Neither of you will see each other's posts or be able to message.`)
    ) {
      return
    }
    try {
      const res = user.isBlocked
        ? await api.unblockUser(user.handle)
        : await api.blockUser(user.handle)
      queryClient.setQueryData(queryKeys.user(handle), {
        ...user,
        isBlocked: res.isBlocked,
        isFollowing: res.isBlocked ? false : user.isFollowing,
      })
      toast.success(res.isBlocked ? `Blocked @${user.handle}` : `Unblocked @${user.handle}`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update block status.'))
    }
  }

  return (
    <div>
      <header
        className="hc-glass sticky top-0 z-20 flex items-center gap-3 border-b px-4 py-2.5"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="hc-btn-ghost p-1.5"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <h1 className="truncate text-base font-bold">{user?.displayName ?? `@${handle}`}</h1>
            {user && <VerifiedBadge verified={user.verified} />}
          </div>
          {user && (
            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
              {formatCount(user.postsCount)} post{user.postsCount === 1 ? '' : 's'}
            </p>
          )}
        </div>
      </header>

      {userQuery.isLoading ? (
        <div className="flex justify-center py-16" style={{ color: 'var(--color-muted)' }}>
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : userQuery.isError || !user ? (
        <div className="px-4 py-16 text-center">
          <p className="text-base font-semibold">This profile is unavailable</p>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
            {userQuery.error ? getErrorMessage(userQuery.error) : 'User not found.'}
          </p>
        </div>
      ) : (
        <>
          {/* Banner */}
          <div
            className="h-36 w-full sm:h-44"
            style={{ backgroundColor: 'var(--color-btn-primary-soft)' }}
          >
            {user.bannerUrl && (
              <img
                src={user.bannerUrl}
                alt={`${user.displayName}'s banner`}
                className="h-full w-full object-cover"
              />
            )}
          </div>

          {/* Profile Header Info */}
          <div className="px-4 pb-4">
            <div className="-mt-12 flex items-end justify-between gap-2">
              <div
                className="rounded-full p-1"
                style={{ backgroundColor: 'var(--color-bg)' }}
              >
                <Avatar src={user.avatarUrl} name={user.displayName} size="xl" />
              </div>

              <div className="flex items-center gap-2 pt-14">
                {user.isSelf ? (
                  <Link to="/settings" className="hc-btn-secondary px-4 py-1.5 text-sm">
                    Edit profile
                  </Link>
                ) : (
                  <>
                    <div ref={menuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setMenuOpen((o) => !o)}
                        aria-label="Profile options"
                        className="hc-btn-secondary h-9 w-9 p-0"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {menuOpen && (
                        <div
                          className="absolute right-0 top-10 z-20 w-44 overflow-hidden rounded-xl border py-1 shadow-xl"
                          style={{
                            backgroundColor: 'var(--color-card)',
                            borderColor: 'var(--color-border)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={handleToggleMute}
                            className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm hc-hover"
                          >
                            <VolumeX className="h-4 w-4" />
                            {user.isMuted ? 'Unmute' : 'Mute'}
                          </button>
                          <button
                            type="button"
                            onClick={handleToggleBlock}
                            className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm hc-hover"
                            style={{ color: 'var(--color-danger)' }}
                          >
                            <Ban className="h-4 w-4" />
                            {user.isBlocked ? 'Unblock' : 'Block'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false)
                              openReport({
                                targetType: 'user',
                                targetId: user.id,
                                label: `@${user.handle}`,
                              })
                            }}
                            className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm hc-hover"
                          >
                            <Flag className="h-4 w-4" />
                            Report
                          </button>
                        </div>
                      )}
                    </div>

                    {!user.isBlocked && (
                      <>
                        <button
                          type="button"
                          onClick={handleMessage}
                          aria-label={`Message @${user.handle}`}
                          className="hc-btn-secondary h-9 w-9 p-0"
                        >
                          <Mail className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleFollow}
                          disabled={followBusy}
                          className={`${user.isFollowing ? 'hc-btn-secondary' : 'hc-btn-primary'} px-4 py-1.5 text-sm`}
                        >
                          {user.isFollowing ? 'Following' : 'Follow'}
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="mt-3">
              <div className="flex items-center gap-1.5">
                <h2 className="text-xl font-extrabold">{user.displayName}</h2>
                <VerifiedBadge verified={user.verified} size="md" />
              </div>
              <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--color-muted)' }}>
                <span>@{user.handle}</span>
                {user.followsYou && (
                  <span
                    className="rounded px-1.5 py-0.5 text-[11px] font-medium"
                    style={{ backgroundColor: 'var(--color-surface-hover)' }}
                  >
                    Follows you
                  </span>
                )}
              </div>

              {user.bio && <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed">{user.bio}</p>}

              <div
                className="mt-2.5 flex items-center gap-1.5 text-xs"
                style={{ color: 'var(--color-muted)' }}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{formatJoinedDate(user.createdAt)}</span>
              </div>

              <div className="mt-3 flex items-center gap-4 text-sm">
                <Link
                  to={`/${encodeURIComponent(user.handle)}/following`}
                  className="hover:underline"
                >
                  <strong>{formatCount(user.followingCount)}</strong>{' '}
                  <span style={{ color: 'var(--color-muted)' }}>Following</span>
                </Link>
                <Link
                  to={`/${encodeURIComponent(user.handle)}/followers`}
                  className="hover:underline"
                >
                  <strong>{formatCount(user.followersCount)}</strong>{' '}
                  <span style={{ color: 'var(--color-muted)' }}>Followers</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Profile Tabs */}
          <div
            className={`grid border-b ${user.isSelf ? 'grid-cols-3' : 'grid-cols-2'}`}
            style={{ borderColor: 'var(--color-border)' }}
            role="tablist"
            aria-label="Profile sections"
          >
            {(
              [
                { id: 'posts', label: 'Posts' },
                { id: 'replies', label: 'Replies' },
                ...(user.isSelf ? [{ id: 'likes' as const, label: 'Likes' }] : []),
              ] as const
            ).map((t) => {
              const active = tab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className="relative py-3 text-center text-sm font-semibold hc-hover"
                  style={{ color: active ? 'var(--color-text)' : 'var(--color-muted)' }}
                >
                  {t.label}
                  {active && (
                    <span
                      className="absolute bottom-0 left-1/2 h-0.5 w-14 -translate-x-1/2 rounded-full"
                      style={{ backgroundColor: 'var(--color-btn-primary)' }}
                    />
                  )}
                </button>
              )
            })}
          </div>

          <InfiniteList
            hasNextPage={Boolean(activeQuery.hasNextPage)}
            isFetchingNextPage={activeQuery.isFetchingNextPage}
            fetchNextPage={() => void activeQuery.fetchNextPage()}
            isLoading={activeQuery.isLoading}
            isError={activeQuery.isError}
            errorMessage={activeQuery.error ? getErrorMessage(activeQuery.error) : undefined}
            onRetry={() => void activeQuery.refetch()}
            isEmpty={items.length === 0}
            emptyState={
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                {tab === 'likes'
                  ? 'Posts you like appear here (private to you).'
                  : tab === 'replies'
                    ? 'No replies yet.'
                    : 'No posts yet.'}
              </p>
            }
          >
            <div className="space-y-3 px-4 py-3">
              {items.map((item, idx) => (
                <PostCard
                  key={`${item.post.id}-${idx}`}
                  post={item.post}
                  repostedBy={item.repostedBy}
                />
              ))}
            </div>
          </InfiniteList>
        </>
      )}
    </div>
  )
}
