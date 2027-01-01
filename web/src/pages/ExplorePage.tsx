import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Hash, Search } from 'lucide-react'
import { InfiniteList } from '../components/InfiniteList.tsx'
import { PostCard } from '../components/PostCard.tsx'
import { UserRow } from '../components/UserRow.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import type { SearchType } from '../types.ts'

export function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q')?.trim() ?? ''
  const rawType = params.get('type')
  const type: SearchType = rawType === 'users' || rawType === 'tags' ? rawType : 'posts'

  const [input, setInput] = useState(q)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed) {
      setParams({})
    } else {
      setParams({ q: trimmed, type })
    }
  }

  const setTab = (nextType: SearchType) => {
    if (q) setParams({ q, type: nextType })
    else setParams({ type: nextType })
  }

  const { data: trending } = useQuery({
    queryKey: queryKeys.trending,
    queryFn: api.getTrending,
    enabled: !q,
  })

  const postsQuery = useInfiniteQuery({
    queryKey: queryKeys.search(q, 'posts'),
    queryFn: ({ pageParam }) => api.searchPosts(q, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: Boolean(q) && type === 'posts',
  })

  const usersQuery = useInfiniteQuery({
    queryKey: queryKeys.search(q, 'users'),
    queryFn: ({ pageParam }) => api.searchUsers(q, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: Boolean(q) && type === 'users',
  })

  const tagsQuery = useInfiniteQuery({
    queryKey: queryKeys.search(q, 'tags'),
    queryFn: ({ pageParam }) => api.searchTags(q, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: Boolean(q) && type === 'tags',
  })

  const posts = postsQuery.data?.pages.flatMap((p) => p.items) ?? []
  const users = usersQuery.data?.pages.flatMap((p) => p.items) ?? []
  const tags = tagsQuery.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <div>
      <header
        className="hc-glass sticky top-0 z-20 border-b px-4 pt-3"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <search>
          <form onSubmit={handleSubmit} className="relative pb-3">
            <Search
              className="pointer-events-none absolute left-3.5 top-3 h-4 w-4"
              style={{ color: 'var(--color-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search posts, people, or #tags..."
              aria-label="Search"
              className="hc-input pl-10 text-sm"
            />
          </form>
        </search>

        {q && (
          <div className="grid grid-cols-3" role="tablist" aria-label="Search categories">
            {(
              [
                { id: 'posts', label: 'Posts' },
                { id: 'users', label: 'People' },
                { id: 'tags', label: 'Tags' },
              ] as const
            ).map((t) => {
              const active = type === t.id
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
                      className="absolute bottom-0 left-1/2 h-[3px] w-12 -translate-x-1/2"
                      style={{ backgroundColor: 'var(--color-btn-primary)' }}
                    />
                  )}
                </button>
              )
            })}
          </div>
        )}
      </header>

      {!q ? (
        <section className="p-4">
          <h1 className="hc-section-label mb-3">Campus conversations · Trending</h1>
          {trending && trending.length > 0 ? (
            <div className="hc-card hc-shadow-sm divide-y overflow-hidden" style={{ borderColor: 'var(--color-border)' }}>
              {trending.map((t, idx) => (
                <Link
                  key={t.tag}
                  to={`/hashtag/${encodeURIComponent(t.tag)}`}
                  className="flex items-center justify-between px-4 py-3 hc-hover"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <div>
                    <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
                      {idx + 1} · Trending
                    </div>
                    <div className="text-sm font-bold" style={{ color: 'var(--color-link)' }}>
                      #{t.tag}
                    </div>
                  </div>
                  <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                    {t.postCount} post{t.postCount === 1 ? '' : 's'}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              No trending hashtags in the last 24 hours yet.
            </p>
          )}
        </section>
      ) : type === 'posts' ? (
        <InfiniteList
          hasNextPage={Boolean(postsQuery.hasNextPage)}
          isFetchingNextPage={postsQuery.isFetchingNextPage}
          fetchNextPage={() => void postsQuery.fetchNextPage()}
          isLoading={postsQuery.isLoading}
          isError={postsQuery.isError}
          errorMessage={postsQuery.error ? getErrorMessage(postsQuery.error) : undefined}
          onRetry={() => void postsQuery.refetch()}
          isEmpty={posts.length === 0}
          emptyState={
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              No posts matching &ldquo;{q}&rdquo;.
            </p>
          }
        >
          <div className="space-y-3 px-4 py-3">
            {posts.map((item, idx) => (
              <PostCard
                key={`${item.post.id}-${idx}`}
                post={item.post}
                repostedBy={item.repostedBy}
              />
            ))}
          </div>
        </InfiniteList>
      ) : type === 'users' ? (
        <InfiniteList
          hasNextPage={Boolean(usersQuery.hasNextPage)}
          isFetchingNextPage={usersQuery.isFetchingNextPage}
          fetchNextPage={() => void usersQuery.fetchNextPage()}
          isLoading={usersQuery.isLoading}
          isError={usersQuery.isError}
          errorMessage={usersQuery.error ? getErrorMessage(usersQuery.error) : undefined}
          onRetry={() => void usersQuery.refetch()}
          isEmpty={users.length === 0}
          emptyState={
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              No students matching &ldquo;{q}&rdquo;.
            </p>
          }
        >
          {users.map((u) => (
            <UserRow key={u.id} user={u} />
          ))}
        </InfiniteList>
      ) : (
        <InfiniteList
          hasNextPage={Boolean(tagsQuery.hasNextPage)}
          isFetchingNextPage={tagsQuery.isFetchingNextPage}
          fetchNextPage={() => void tagsQuery.fetchNextPage()}
          isLoading={tagsQuery.isLoading}
          isError={tagsQuery.isError}
          errorMessage={tagsQuery.error ? getErrorMessage(tagsQuery.error) : undefined}
          onRetry={() => void tagsQuery.refetch()}
          isEmpty={tags.length === 0}
          emptyState={
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              No tags matching &ldquo;{q}&rdquo;.
            </p>
          }
        >
          {tags.map((t) => (
            <Link
              key={t.tag}
              to={`/hashtag/${encodeURIComponent(t.tag)}`}
              className="flex items-center justify-between border-b px-4 py-3.5 hc-hover"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div className="flex items-center gap-2.5">
                <Hash className="h-4 w-4" style={{ color: 'var(--color-btn-primary)' }} />
                <span className="font-semibold">#{t.tag}</span>
              </div>
              <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                {t.postCount} post{t.postCount === 1 ? '' : 's'}
              </span>
            </Link>
          ))}
        </InfiniteList>
      )}
    </div>
  )
}
