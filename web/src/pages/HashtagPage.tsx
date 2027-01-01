import { useNavigate, useParams } from 'react-router-dom'
import { useInfiniteQuery } from '@tanstack/react-query'
import { ArrowLeft, Hash } from 'lucide-react'
import { InfiniteList } from '../components/InfiniteList.tsx'
import { PostCard } from '../components/PostCard.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { queryKeys } from '../lib/queryKeys.ts'

export function HashtagPage() {
  const { tag = '' } = useParams()
  const navigate = useNavigate()
  const cleanTag = tag.replace(/^#/, '').toLowerCase()

  const query = useInfiniteQuery({
    queryKey: queryKeys.hashtagPosts(cleanTag),
    queryFn: ({ pageParam }) => api.getHashtagPosts(cleanTag, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: Boolean(cleanTag),
  })

  const items = query.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <div>
      <header
        className="hc-glass sticky top-0 z-20 flex items-center gap-3 border-b px-4 py-3"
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
        <div className="flex items-center gap-1.5">
          <Hash className="h-5 w-5" style={{ color: 'var(--color-btn-primary)' }} aria-hidden="true" />
          <h1 className="text-lg font-bold">{cleanTag}</h1>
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
        isEmpty={items.length === 0}
        emptyState={
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
            No posts tagged #{cleanTag} yet.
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
    </div>
  )
}
