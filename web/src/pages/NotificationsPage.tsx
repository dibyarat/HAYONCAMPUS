import { Link } from 'react-router-dom'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { AtSign, CheckCheck, Heart, MessageCircle, Quote, Repeat2, UserPlus } from 'lucide-react'
import { Avatar } from '../components/Avatar.tsx'
import { InfiniteList } from '../components/InfiniteList.tsx'
import { VerifiedBadge } from '../components/VerifiedBadge.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { formatRelativeTime } from '../lib/format.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'
import type { Notification } from '../types.ts'

function notificationMeta(n: Notification) {
  switch (n.kind) {
    case 'like':
      return { icon: Heart, color: 'var(--color-danger)', text: 'liked your post' }
    case 'reply':
      return { icon: MessageCircle, color: 'var(--color-btn-primary)', text: 'replied to your post' }
    case 'repost':
      return { icon: Repeat2, color: 'var(--color-success)', text: 'reposted your post' }
    case 'quote':
      return { icon: Quote, color: 'var(--color-btn-primary)', text: 'quoted your post' }
    case 'follow':
      return { icon: UserPlus, color: 'var(--color-btn-primary)', text: 'followed you' }
    case 'mention':
      return { icon: AtSign, color: 'var(--color-btn-primary)', text: 'mentioned you' }
  }
}

export function NotificationsPage() {
  const queryClient = useQueryClient()
  const toast = useToast()

  const query = useInfiniteQuery({
    queryKey: queryKeys.notifications,
    queryFn: ({ pageParam }) => api.getNotifications(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
  })

  const markReadMutation = useMutation({
    mutationFn: api.markAllNotificationsRead,
    onSuccess: () => {
      queryClient.setQueryData(queryKeys.unreadNotifications, { count: 0 })
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications })
      toast.success('All notifications marked as read')
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Could not mark notifications as read.'))
    },
  })

  const items = query.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <div>
      <header
        className="hc-glass sticky top-0 z-20 flex items-center justify-between border-b px-4 py-3"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <h1 className="text-lg font-bold">Notifications</h1>
        <button
          type="button"
          onClick={() => markReadMutation.mutate()}
          disabled={markReadMutation.isPending}
          className="hc-btn-ghost text-xs font-semibold"
          style={{ color: 'var(--color-link)' }}
        >
          <CheckCheck className="h-4 w-4" />
          Mark all read
        </button>
      </header>

      <InfiniteList
        hasNextPage={Boolean(query.hasNextPage)}
        isFetchingNextPage={query.isFetchingNextPage}
        fetchNextPage={() => void query.fetchNextPage()}
        isLoading={query.isLoading}
        isError={query.isError}
        errorMessage={query.error ? getErrorMessage(query.error) : undefined}
        onRetry={() => void query.refetch()}
        isEmpty={items.length === 0}
        emptyState={
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
            No notifications yet.
          </p>
        }
      >
        {items.map((n) => {
          const meta = notificationMeta(n)
          const Icon = meta.icon
          const targetHref = n.post ? `/post/${n.post.id}` : `/${encodeURIComponent(n.actor.handle)}`
          return (
            <Link
              key={n.id}
              to={targetHref}
              className="flex gap-3 border-b px-4 py-3.5 hc-hover"
              style={{
                borderColor: 'var(--color-border)',
                backgroundColor: n.read ? undefined : 'var(--color-btn-primary-soft)',
              }}
            >
              <div className="mt-1 shrink-0" style={{ color: meta.color }}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Avatar src={n.actor.avatarUrl} name={n.actor.displayName} size="sm" />
                  <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </div>
                <p className="mt-1.5 text-sm">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    {n.actor.displayName}
                    <VerifiedBadge verified={n.actor.verified} />
                  </span>{' '}
                  <span style={{ color: 'var(--color-muted)' }}>@{n.actor.handle}</span> {meta.text}
                </p>
                {n.post && !n.post.deleted && n.post.body && (
                  <p
                    className="mt-1 line-clamp-2 text-sm"
                    style={{ color: 'var(--color-muted)' }}
                  >
                    {n.post.body}
                  </p>
                )}
              </div>
            </Link>
          )
        })}
      </InfiniteList>
    </div>
  )
}
