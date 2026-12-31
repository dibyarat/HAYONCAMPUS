import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Quote,
  Repeat2,
  Share2,
  Trash2,
  VolumeX,
  Ban,
} from 'lucide-react'
import { useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { Avatar } from './Avatar.tsx'
import { VerifiedBadge } from './VerifiedBadge.tsx'
import { RichText } from './RichText.tsx'
import { MediaGrid } from './MediaGrid.tsx'
import { useAppModals } from './appModalsContext.ts'
import { api, getErrorMessage } from '../lib/api.ts'
import { useMe } from '../lib/auth.ts'
import { formatCount, formatFullDate, formatRelativeTime } from '../lib/format.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'
import type { FeedItem, Page, Post, UserSummary } from '../types.ts'

type PostCardProps = {
  post: Post
  repostedBy?: UserSummary | null
  isFocused?: boolean
}

function patchPostInCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  postId: string,
  updater: (p: Post) => Post,
) {
  // Update single post cache
  queryClient.setQueryData<Post>(queryKeys.post(postId), (old) => (old ? updater(old) : old))

  // Update all infinite feed/post caches
  queryClient.setQueriesData<InfiniteData<Page<FeedItem | Post>>>(
    {
      predicate: (q) => {
        const first = q.queryKey[0]
        return (
          first === 'feed' ||
          first === 'hashtag' ||
          first === 'search' ||
          first === 'user' ||
          first === 'me' ||
          first === 'post'
        )
      },
    },
    (old) => {
      if (!old || !Array.isArray(old.pages)) return old
      let changed = false
      const nextPages = old.pages.map((page) => {
        if (!page || !Array.isArray(page.items)) return page
        const nextItems = page.items.map((item) => {
          if (item && typeof item === 'object' && 'post' in item) {
            const fi = item as FeedItem
            if (fi.post.id === postId) {
              changed = true
              return { ...fi, post: updater(fi.post) }
            }
          } else if (item && typeof item === 'object' && 'id' in item && 'author' in item) {
            const p = item as Post
            if (p.id === postId) {
              changed = true
              return updater(p)
            }
          }
          return item
        })
        return { ...page, items: nextItems }
      })
      return changed ? { ...old, pages: nextPages } : old
    },
  )
}

export function PostCard({ post, repostedBy, isFocused = false }: PostCardProps) {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const { openCompose, openReport } = useAppModals()

  const [menuOpen, setMenuOpen] = useState(false)
  const [repostMenuOpen, setRepostMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const repostRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen && !repostMenuOpen) return
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
      if (repostRef.current && !repostRef.current.contains(e.target as Node)) setRepostMenuOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [menuOpen, repostMenuOpen])

  if (post.deleted) {
    return (
      <article
        className="border-b px-4 py-4 text-sm italic"
        style={{ borderColor: 'var(--color-border)', color: 'var(--color-muted)' }}
      >
        This post is unavailable.
      </article>
    )
  }

  const isOwn = me?.id === post.author.id

  const handleToggleLike = async () => {
    const prevLiked = post.likedByMe
    const prevCount = post.likeCount
    const nextLiked = !prevLiked
    const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1))

    patchPostInCaches(queryClient, post.id, (p) => ({
      ...p,
      likedByMe: nextLiked,
      likeCount: nextCount,
    }))

    try {
      const res = nextLiked ? await api.likePost(post.id) : await api.unlikePost(post.id)
      patchPostInCaches(queryClient, post.id, (p) => ({
        ...p,
        likedByMe: res.liked,
        likeCount: res.likeCount,
      }))
    } catch (err) {
      patchPostInCaches(queryClient, post.id, (p) => ({
        ...p,
        likedByMe: prevLiked,
        likeCount: prevCount,
      }))
      toast.error(getErrorMessage(err, 'Could not update like.'))
    }
  }

  const handleToggleRepost = async () => {
    setRepostMenuOpen(false)
    const prevReposted = post.repostedByMe
    const prevCount = post.repostCount
    const nextReposted = !prevReposted
    const nextCount = Math.max(0, prevCount + (nextReposted ? 1 : -1))

    patchPostInCaches(queryClient, post.id, (p) => ({
      ...p,
      repostedByMe: nextReposted,
      repostCount: nextCount,
    }))

    try {
      const res = nextReposted ? await api.repostPost(post.id) : await api.unrepostPost(post.id)
      patchPostInCaches(queryClient, post.id, (p) => ({
        ...p,
        repostedByMe: res.reposted,
        repostCount: res.repostCount,
      }))
      toast.success(res.reposted ? 'Reposted' : 'Removed repost')
    } catch (err) {
      patchPostInCaches(queryClient, post.id, (p) => ({
        ...p,
        repostedByMe: prevReposted,
        repostCount: prevCount,
      }))
      toast.error(getErrorMessage(err, 'Could not update repost.'))
    }
  }

  const handleShare = async () => {
    const url = `${window.location.origin}/post/${post.id}`
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Post link copied to clipboard')
    } catch {
      toast.info(url)
    }
  }

  const handleDelete = async () => {
    setMenuOpen(false)
    if (!window.confirm('Delete this post? This cannot be undone.')) return
    try {
      await api.deletePost(post.id)
      patchPostInCaches(queryClient, post.id, (p) => ({
        ...p,
        deleted: true,
        body: '',
        media: [],
      }))
      toast.success('Post deleted')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete post.'))
    }
  }

  const handleMute = async () => {
    setMenuOpen(false)
    try {
      await api.muteUser(post.author.handle)
      toast.success(`Muted @${post.author.handle}`)
      void queryClient.invalidateQueries({ queryKey: queryKeys.feedHome })
      void queryClient.invalidateQueries({ queryKey: queryKeys.feedForYou })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not mute user.'))
    }
  }

  const handleBlock = async () => {
    setMenuOpen(false)
    if (!window.confirm(`Block @${post.author.handle}? Neither of you will see each other's posts or be able to message.`)) {
      return
    }
    try {
      await api.blockUser(post.author.handle)
      toast.success(`Blocked @${post.author.handle}`)
      void queryClient.invalidateQueries({ queryKey: queryKeys.feedHome })
      void queryClient.invalidateQueries({ queryKey: queryKeys.feedForYou })
      void queryClient.invalidateQueries({ queryKey: queryKeys.user(post.author.handle) })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not block user.'))
    }
  }

  return (
    <article
      className={`border-b px-4 py-3.5 ${isFocused ? '' : 'hc-hover'}`}
      style={{ borderColor: 'var(--color-border)' }}
    >
      {repostedBy && (
        <div
          className="mb-1.5 flex items-center gap-2 pl-8 text-xs font-medium"
          style={{ color: 'var(--color-muted)' }}
        >
          <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
          <Link to={`/${encodeURIComponent(repostedBy.handle)}`} className="hover:underline">
            {repostedBy.displayName} reposted
          </Link>
        </div>
      )}

      <div className="flex gap-3">
        <Link
          to={`/${encodeURIComponent(post.author.handle)}`}
          className="shrink-0 self-start rounded-full"
          aria-label={`View @${post.author.handle}'s profile`}
        >
          <Avatar src={post.author.avatarUrl} name={post.author.displayName} size="md" />
        </Link>

        <div className="min-w-0 flex-1">
          {/* Header row */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
              <Link
                to={`/${encodeURIComponent(post.author.handle)}`}
                className="truncate font-semibold hover:underline"
              >
                {post.author.displayName}
              </Link>
              <VerifiedBadge verified={post.author.verified} />
              <Link
                to={`/${encodeURIComponent(post.author.handle)}`}
                className="truncate"
                style={{ color: 'var(--color-muted)' }}
              >
                @{post.author.handle}
              </Link>
              <span aria-hidden="true" style={{ color: 'var(--color-muted)' }}>
                ·
              </span>
              <Link
                to={`/post/${post.id}`}
                title={formatFullDate(post.createdAt)}
                className="hover:underline"
                style={{ color: 'var(--color-muted)' }}
              >
                {formatRelativeTime(post.createdAt)}
              </Link>
            </div>

            {/* More menu */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="More options"
                aria-expanded={menuOpen}
                className="hc-btn-ghost p-1"
                style={{ color: 'var(--color-muted)' }}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {menuOpen && (
                <div
                  className="absolute right-0 top-8 z-20 w-48 overflow-hidden rounded-xl border py-1 shadow-xl"
                  style={{
                    backgroundColor: 'var(--color-card)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  {isOwn ? (
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm hc-hover"
                      style={{ color: 'var(--color-danger)' }}
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete post
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false)
                          openReport({
                            targetType: 'post',
                            targetId: post.id,
                            label: `post by @${post.author.handle}`,
                          })
                        }}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm hc-hover"
                      >
                        <Flag className="h-4 w-4" />
                        Report post
                      </button>
                      <button
                        type="button"
                        onClick={handleMute}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm hc-hover"
                      >
                        <VolumeX className="h-4 w-4" />
                        Mute @{post.author.handle}
                      </button>
                      <button
                        type="button"
                        onClick={handleBlock}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm hc-hover"
                        style={{ color: 'var(--color-danger)' }}
                      >
                        <Ban className="h-4 w-4" />
                        Block @{post.author.handle}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {post.replyToHandle && (
            <div className="mt-0.5 text-xs" style={{ color: 'var(--color-muted)' }}>
              Replying to{' '}
              <Link
                to={`/${encodeURIComponent(post.replyToHandle)}`}
                className="hover:underline"
                style={{ color: 'var(--color-link)' }}
              >
                @{post.replyToHandle}
              </Link>
            </div>
          )}

          {/* Post body */}
          <div className={isFocused ? 'mt-2 text-base leading-relaxed' : 'mt-1 text-[15px] leading-relaxed'}>
            {isFocused ? (
              <RichText text={post.body} />
            ) : (
              <Link to={`/post/${post.id}`} className="block">
                <RichText text={post.body} />
              </Link>
            )}
          </div>

          {/* Attached media */}
          <MediaGrid media={post.media} />

          {/* Quoted post embed */}
          {post.quote && (
            <div className="mt-2.5">
              {post.quote.deleted ? (
                <div
                  className="rounded-xl border px-3 py-2.5 text-xs italic"
                  style={{ borderColor: 'var(--color-border)', color: 'var(--color-muted)' }}
                >
                  This post is unavailable.
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate(`/post/${post.quote!.id}`)}
                  className="block w-full rounded-xl border p-3 text-left hc-hover"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <div className="flex items-center gap-1.5 text-xs">
                    <Avatar
                      src={post.quote.author.avatarUrl}
                      name={post.quote.author.displayName}
                      size="xs"
                    />
                    <span className="truncate font-semibold">{post.quote.author.displayName}</span>
                    <VerifiedBadge verified={post.quote.author.verified} />
                    <span className="truncate" style={{ color: 'var(--color-muted)' }}>
                      @{post.quote.author.handle}
                    </span>
                    <span style={{ color: 'var(--color-muted)' }}>·</span>
                    <span style={{ color: 'var(--color-muted)' }}>
                      {formatRelativeTime(post.quote.createdAt)}
                    </span>
                  </div>
                  {post.quote.body && (
                    <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-sm">{post.quote.body}</p>
                  )}
                  {post.quote.media.length > 0 && (
                    <div className="mt-1.5 text-xs" style={{ color: 'var(--color-muted)' }}>
                      [{post.quote.media.length} image{post.quote.media.length > 1 ? 's' : ''}]
                    </div>
                  )}
                </button>
              )}
            </div>
          )}

          {isFocused && (
            <div
              className="mt-3 border-b pb-3 text-xs"
              style={{ borderColor: 'var(--color-border)', color: 'var(--color-muted)' }}
            >
              {formatFullDate(post.createdAt)}
            </div>
          )}

          {/* Action bar */}
          <div
            className="mt-2.5 flex max-w-md items-center justify-between"
            style={{ color: 'var(--color-muted)' }}
          >
            {/* Reply */}
            <button
              type="button"
              onClick={() => openCompose({ kind: 'reply', post })}
              aria-label={`Reply (${post.replyCount})`}
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs hc-hover"
            >
              <MessageCircle className="h-4 w-4" />
              <span className="tabular-nums">{post.replyCount > 0 ? formatCount(post.replyCount) : ''}</span>
            </button>

            {/* Repost / Quote */}
            <div ref={repostRef} className="relative">
              <button
                type="button"
                onClick={() => setRepostMenuOpen((o) => !o)}
                aria-label={`Repost (${post.repostCount})`}
                aria-expanded={repostMenuOpen}
                className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs hc-hover"
                style={{ color: post.repostedByMe ? 'var(--color-success)' : undefined }}
              >
                <Repeat2 className="h-4 w-4" />
                <span className="tabular-nums">{post.repostCount > 0 ? formatCount(post.repostCount) : ''}</span>
              </button>
              {repostMenuOpen && (
                <div
                  className="absolute left-0 top-8 z-20 w-40 overflow-hidden rounded-xl border py-1 shadow-xl"
                  style={{
                    backgroundColor: 'var(--color-card)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  <button
                    type="button"
                    onClick={handleToggleRepost}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hc-hover"
                  >
                    <Repeat2 className="h-4 w-4" />
                    {post.repostedByMe ? 'Undo repost' : 'Repost'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRepostMenuOpen(false)
                      openCompose({ kind: 'quote', post })
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hc-hover"
                  >
                    <Quote className="h-4 w-4" />
                    Quote
                  </button>
                </div>
              )}
            </div>

            {/* Like */}
            <button
              type="button"
              onClick={handleToggleLike}
              aria-label={post.likedByMe ? `Unlike (${post.likeCount})` : `Like (${post.likeCount})`}
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs hc-hover"
              style={{ color: post.likedByMe ? 'var(--color-danger)' : undefined }}
            >
              <Heart className="h-4 w-4" fill={post.likedByMe ? 'currentColor' : 'none'} />
              <span className="tabular-nums">{post.likeCount > 0 ? formatCount(post.likeCount) : ''}</span>
            </button>

            {/* Share */}
            <button
              type="button"
              onClick={handleShare}
              aria-label="Copy link to post"
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs hc-hover"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
