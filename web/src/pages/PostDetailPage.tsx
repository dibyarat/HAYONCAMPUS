import { useNavigate, useParams } from 'react-router-dom'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Composer } from '../components/Composer.tsx'
import { InfiniteList } from '../components/InfiniteList.tsx'
import { PostCard } from '../components/PostCard.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { queryKeys } from '../lib/queryKeys.ts'

export function PostDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()

  const postQuery = useQuery({
    queryKey: queryKeys.post(id),
    queryFn: () => api.getPost(id),
    enabled: Boolean(id),
  })

  const ancestorsQuery = useQuery({
    queryKey: queryKeys.postAncestors(id),
    queryFn: () => api.getPostAncestors(id),
    enabled: Boolean(id),
  })

  const repliesQuery = useInfiniteQuery({
    queryKey: queryKeys.postReplies(id),
    queryFn: ({ pageParam }) => api.getPostReplies(id, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: Boolean(id),
  })

  const replies = repliesQuery.data?.pages.flatMap((p) => p.items) ?? []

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
        <h1 className="text-lg font-bold">Post</h1>
      </header>

      {postQuery.isLoading ? (
        <div className="flex justify-center py-12" style={{ color: 'var(--color-muted)' }}>
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : postQuery.isError || !postQuery.data ? (
        <div className="px-4 py-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {postQuery.error ? getErrorMessage(postQuery.error) : 'Post not found.'}
        </div>
      ) : (
        <>
          {/* Ancestors */}
          {ancestorsQuery.data && ancestorsQuery.data.length > 0 && (
            <div>
              {ancestorsQuery.data.map((anc) => (
                <PostCard key={anc.id} post={anc} />
              ))}
            </div>
          )}

          {/* Focused Post */}
          <PostCard post={postQuery.data} isFocused />

          {/* Reply Composer */}
          {!postQuery.data.deleted && (
            <div className="border-b px-4 py-3.5" style={{ borderColor: 'var(--color-border)' }}>
              <Composer replyTo={postQuery.data} />
            </div>
          )}

          {/* Replies */}
          <InfiniteList
            hasNextPage={Boolean(repliesQuery.hasNextPage)}
            isFetchingNextPage={repliesQuery.isFetchingNextPage}
            fetchNextPage={() => void repliesQuery.fetchNextPage()}
            isLoading={repliesQuery.isLoading}
            isError={repliesQuery.isError}
            errorMessage={repliesQuery.error ? getErrorMessage(repliesQuery.error) : undefined}
            onRetry={() => void repliesQuery.refetch()}
            isEmpty={replies.length === 0}
            emptyState={
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                No replies yet.
              </p>
            }
          >
            <div className="space-y-3 px-4 py-3">
              {replies.map((r) => (
                <PostCard key={r.id} post={r} />
              ))}
            </div>
          </InfiniteList>
        </>
      )}
    </div>
  )
}
