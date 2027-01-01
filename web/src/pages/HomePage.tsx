import { useRef, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Sparkles, X } from 'lucide-react'
import { Composer } from '../components/Composer.tsx'
import { InfiniteList } from '../components/InfiniteList.tsx'
import { PostCard } from '../components/PostCard.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { queryKeys } from '../lib/queryKeys.ts'

type FeedTab = 'foryou' | 'following'

const CONVERSATION_PROMPTS = [
  {
    label: 'Campus food hot takes',
    draft: 'Campus food hot take: ',
  },
  {
    label: 'Your first week',
    draft: 'Something I wish I knew during my first week of college: ',
  },
  {
    label: 'Weekend plans',
    draft: 'Weekend plans on campus — ',
  },
] as const

export function HomePage() {
  const [tab, setTab] = useState<FeedTab>('foryou')
  const [bannerDismissed, setBannerDismissed] = useState(false)
  const [draftRequest, setDraftRequest] = useState<{ text: string; seq: number } | null>(null)
  const composerBoxRef = useRef<HTMLDivElement | null>(null)

  const query = useInfiniteQuery({
    queryKey: tab === 'foryou' ? queryKeys.feedForYou : queryKeys.feedHome,
    queryFn: ({ pageParam }) =>
      tab === 'foryou' ? api.getForYouFeed(pageParam) : api.getHomeFeed(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  })

  const items = query.data?.pages.flatMap((p) => p.items) ?? []
  const hasPosts = items.length > 0

  const handleUsePrompt = (draft: string) => {
    setDraftRequest((prev) => ({ text: draft, seq: (prev?.seq ?? 0) + 1 }))
    composerBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <div>
      {/* Sticky Header with Feed Tabs */}
      <header
        className="hc-glass sticky top-0 z-20 border-b"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center justify-between px-4 pt-3 md:hidden">
          <span className="font-wordmark text-lg font-extrabold tracking-tight">
            <span>Hayon</span>
            <span style={{ color: 'var(--accent-text)' }}>Campus</span>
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
                className="relative py-3.5 text-center text-sm font-bold tracking-tight hc-hover"
                style={{ color: active ? 'var(--color-text)' : 'var(--color-muted)' }}
              >
                {t.label}
                {active && (
                  <span
                    className="absolute bottom-0 left-1/2 h-[3px] w-16 -translate-x-1/2"
                    style={{ backgroundColor: 'var(--color-btn-primary)' }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </header>

      <div className="space-y-4 px-4 py-4">
        {/* Compact Purple Student Commons Banner (auto-hidden on mobile when feed is populated) */}
        {!bannerDismissed && (
          <section
            aria-label="The Student Commons"
            className={`hc-shadow-lime relative overflow-hidden rounded border border-[#111019]/20 bg-[#7D39EB] px-4 py-3.5 text-white sm:px-5 sm:py-4 ${
              hasPosts ? 'hidden sm:block' : 'block'
            }`}
          >
            {/* Subtle diagonal stripes on the right side */}
            <div
              aria-hidden="true"
              className="hc-stripes pointer-events-none absolute inset-y-0 right-0 w-24 sm:w-32"
            />
            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <p className="font-mono-meta text-[11px] font-bold uppercase tracking-[0.14em] text-white/90">
                  THE STUDENT COMMONS
                </p>
                <h1 className="font-display text-xl font-bold leading-snug tracking-tight text-white sm:text-2xl">
                  <span>Your campus. </span>
                  <span className="inline-block bg-[#C6FF33] px-1.5 py-0.5 text-[#111019]">
                    Your stories.
                  </span>
                </h1>
                <p className="text-xs leading-relaxed text-white/90 sm:text-sm">
                  Share the moments that make college yours.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                aria-label="Dismiss welcome banner"
                className="relative z-10 shrink-0 rounded p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {/* Inline Composer Card */}
        <div ref={composerBoxRef} className="hc-card hc-shadow-sm p-4">
          <Composer draftRequest={draftRequest} />
        </div>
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
        isEmpty={!hasPosts}
        emptyState={
          <section
            aria-label="Conversation ideas"
            className="hc-card hc-shadow-sm mx-auto max-w-lg p-5 text-left"
          >
            <div className="mb-2 flex items-center gap-2">
              <Sparkles
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--accent-text)' }}
                aria-hidden="true"
              />
              <span className="hc-section-label">
                {tab === 'following' ? 'Following feed' : 'Conversation ideas'}
              </span>
            </div>

            <h2 className="font-display text-lg font-bold tracking-tight">
              {tab === 'following'
                ? 'Your Following feed is quiet right now'
                : 'The noticeboard is open — kick off a thread'}
            </h2>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
              {tab === 'following'
                ? 'Follow verified students from Explore to see their posts here, or start a conversation of your own.'
                : 'No posts yet. Pick a prompt below to drop a starter draft into the composer — edit it however you like before posting.'}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {CONVERSATION_PROMPTS.map((prompt) => (
                <button
                  key={prompt.label}
                  type="button"
                  onClick={() => handleUsePrompt(prompt.draft)}
                  className="hc-btn-secondary px-3 py-1.5 text-xs font-bold"
                >
                  + {prompt.label}
                </button>
              ))}
            </div>
          </section>
        }
      >
        <div className="space-y-3 px-4 pb-4">
          {items.map((item, idx) => (
            <PostCard
              key={`${item.post.id}-${item.repostedBy?.id ?? 'orig'}-${idx}`}
              post={item.post}
              repostedBy={item.repostedBy}
            />
          ))}
        </div>
      </InfiniteList>
    </div>
  )
}
