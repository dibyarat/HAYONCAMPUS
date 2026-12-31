import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Avatar } from './Avatar.tsx'
import { VerifiedBadge } from './VerifiedBadge.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { useMe } from '../lib/auth.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'
import type { UserListItem } from '../types.ts'

export function UserRow({ user, compact = false }: { user: UserListItem; compact?: boolean }) {
  const { data: me } = useMe()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [following, setFollowing] = useState(user.isFollowing)
  const [busy, setBusy] = useState(false)

  const isSelf = me?.id === user.id

  const handleToggleFollow = async () => {
    const next = !following
    setFollowing(next)
    setBusy(true)
    try {
      const res = next ? await api.followUser(user.handle) : await api.unfollowUser(user.handle)
      setFollowing(res.isFollowing)
      void queryClient.invalidateQueries({ queryKey: queryKeys.user(user.handle) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.suggestions })
      void queryClient.invalidateQueries({ queryKey: queryKeys.feedHome })
    } catch (err) {
      setFollowing(!next)
      toast.error(getErrorMessage(err, 'Could not update follow status.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={`flex items-start justify-between gap-3 ${compact ? 'py-2' : 'border-b px-4 py-3 hc-hover'}`}
      style={compact ? undefined : { borderColor: 'var(--color-border)' }}
    >
      <Link
        to={`/${encodeURIComponent(user.handle)}`}
        className="flex min-w-0 flex-1 items-start gap-3"
      >
        <Avatar src={user.avatarUrl} name={user.displayName} size={compact ? 'sm' : 'md'} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <span className="truncate text-sm font-semibold hover:underline">{user.displayName}</span>
            <VerifiedBadge verified={user.verified} />
          </div>
          <div className="truncate text-xs" style={{ color: 'var(--color-muted)' }}>
            @{user.handle}
          </div>
          {!compact && user.bio && (
            <p className="mt-1 line-clamp-2 text-sm" style={{ color: 'var(--color-text)' }}>
              {user.bio}
            </p>
          )}
        </div>
      </Link>

      {!isSelf && (
        <button
          type="button"
          onClick={handleToggleFollow}
          disabled={busy}
          className={`${following ? 'hc-btn-secondary' : 'hc-btn-primary'} shrink-0 px-3.5 py-1 text-xs`}
        >
          {following ? 'Following' : 'Follow'}
        </button>
      )}
    </div>
  )
}
