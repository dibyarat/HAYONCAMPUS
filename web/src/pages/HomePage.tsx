import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Composer } from '../components/Composer.tsx'
import { InfiniteList } from '../components/InfiniteList.tsx'
import { PostCard } from '../components/PostCard.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { queryKeys } from '../lib/queryKeys.ts'

type FeedTab = 'foryou' | 'following'

export function HomePage() {
  const [tab, setTab] = useState<FeedTab>('foryou')

  const query = useInfiniteQuery({
    queryKey: tab === 'foryou' ? queryKeys.feedForYou : queryKeys.feedHome,
    queryFn: ({ pageParam }) =>
      tab === 'foryou' ? api.getForYouFeed(pageParam) : api.getHomeFeed(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  })

  const items = query.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <div>
      {/* Sticky Header with Tabs */}
      <header
        className="hc-glass sticky top-0 z-20 border-b"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center justify-between px-4 pt-3 md:hidden">
          <span className="font-wordmark text-lg font-extrabold">
            <span>Hayon</span>
            <span style={{ color: 'var(--color-btn-primary)' }}>Campus</span>
          </span>
          <ThemeToggle />
        </div>
        <div className="grid grid-cols-2" role="tablist" aria-label="Home feeds">
          {(
            [
              { id: 'foryou', label: 'For you' },
              { id: 'following', label: 'Following' },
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
                className="relative py-3.5 text-center text-sm font-semibold hc-hover"
                style={{ color: active ? 'var(--color-text)' : 'var(--color-muted)' }}
              >
                {t.label}
                {active && (
                  <span
                    className="absolute bottom-0 left-1/2 h-0.5 w-16 -translate-x-1/2 rounded-full"
                    style={{ backgroundColor: 'var(--color-btn-primary)' }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </header>

      {/* Inline Composer */}
      <div className="border-b px-4 py-3.5" style={{ borderColor: 'var(--color-border)' }}>
        <Composer />
      </div>

      {/* Feed */}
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
          <div className="space-y-2">
            <p className="text-base font-semibold">
              {tab === 'following' ? 'Your Following feed is quiet' : 'No posts yet'}
            </p>
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              {tab === 'following'
                ? 'Follow verified students from Explore to see their posts here.'
                : 'Be the first to start a conversation!'}
            </p>
          </div>
        }
      >
        {items.map((item, idx) => (
          <PostCard
            key={`${item.post.id}-${item.repostedBy?.id ?? 'orig'}-${idx}`}
            post={item.post}
            repostedBy={item.repostedBy}
          />
        ))}
      </InfiniteList>
    </div>
  )
}
