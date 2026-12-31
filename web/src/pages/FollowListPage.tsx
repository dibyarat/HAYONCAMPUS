import { Link, useNavigate, useParams } from 'react-router-dom'
import { useInfiniteQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { InfiniteList } from '../components/InfiniteList.tsx'
import { UserRow } from '../components/UserRow.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { queryKeys } from '../lib/queryKeys.ts'

export function FollowListPage({ mode }: { mode: 'followers' | 'following' }) {
  const { handle: rawHandle = '' } = useParams()
  const handle = rawHandle.replace(/^@/, '')
  const navigate = useNavigate()

  const query = useInfiniteQuery({
    queryKey:
      mode === 'followers' ? queryKeys.userFollowers(handle) : queryKeys.userFollowing(handle),
    queryFn: ({ pageParam }) =>
      mode === 'followers'
        ? api.getFollowers(handle, pageParam)
        : api.getFollowing(handle, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: Boolean(handle),
  })

  const users = query.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <div>
      <header
        className="hc-glass sticky top-0 z-20 border-b"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => navigate(`/${encodeURIComponent(handle)}`)}
            aria-label="Back to profile"
            className="hc-btn-ghost p-1.5"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-lg font-bold">@{handle}</h1>
        </div>

        <div className="grid grid-cols-2">
          <Link
            to={`/${encodeURIComponent(handle)}/followers`}
            className="relative py-3 text-center text-sm font-semibold hc-hover"
            style={{ color: mode === 'followers' ? 'var(--color-text)' : 'var(--color-muted)' }}
          >
            Followers
            {mode === 'followers' && (
              <span
                className="absolute bottom-0 left-1/2 h-0.5 w-16 -translate-x-1/2 rounded-full"
                style={{ backgroundColor: 'var(--color-btn-primary)' }}
              />
            )}
          </Link>
          <Link
            to={`/${encodeURIComponent(handle)}/following`}
            className="relative py-3 text-center text-sm font-semibold hc-hover"
            style={{ color: mode === 'following' ? 'var(--color-text)' : 'var(--color-muted)' }}
          >
            Following
            {mode === 'following' && (
              <span
                className="absolute bottom-0 left-1/2 h-0.5 w-16 -translate-x-1/2 rounded-full"
                style={{ backgroundColor: 'var(--color-btn-primary)' }}
              />
            )}
          </Link>
        </div>
      </header>

      <InfiniteList
        hasNextPage={Boolean(query.hasNextPage)}
        isFetchingNextPage={query.isFetchingNextPage}
        fetchNextPage={() => void query.fetchNextPage()}
        isLoading={query.isLoading}
        isError={query.isError}
        errorMessage={query.error ? getErrorMessage(query.error) : undefined}
        onRetry={() => void query.refetch()}
        isEmpty={users.length === 0}
        emptyState={
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
            {mode === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}
          </p>
        }
      >
        {users.map((u) => (
          <UserRow key={u.id} user={u} />
        ))}
      </InfiniteList>
    </div>
  )
}
