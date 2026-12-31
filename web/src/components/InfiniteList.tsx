import { useEffect, useRef, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

type InfiniteListProps = {
  hasNextPage: boolean
  isFetchingNextPage: boolean
  fetchNextPage: () => void
  isLoading: boolean
  isError: boolean
  errorMessage?: string
  onRetry?: () => void
  isEmpty: boolean
  emptyState: ReactNode
  children: ReactNode
}

export function InfiniteList({
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  isEmpty,
  emptyState,
  children,
}: InfiniteListProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasNextPage || isFetchingNextPage) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          fetchNextPage()
        }
      },
      { rootMargin: '300px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12" style={{ color: 'var(--color-muted)' }}>
        <Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="px-4 py-10 text-center">
        <p className="text-sm" style={{ color: 'var(--color-danger)' }}>
          {errorMessage || 'Could not load items.'}
        </p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="hc-btn-secondary mt-3 text-sm">
            Try again
          </button>
        )}
      </div>
    )
  }

  if (isEmpty) {
    return <div className="px-4 py-12 text-center">{emptyState}</div>
  }

  return (
    <div>
      {children}
      <div ref={sentinelRef} className="flex items-center justify-center py-6">
        {isFetchingNextPage ? (
          <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--color-muted)' }} aria-label="Loading more" />
        ) : !hasNextPage ? (
          <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
            You’ve reached the end.
          </span>
        ) : null}
      </div>
    </div>
  )
}
