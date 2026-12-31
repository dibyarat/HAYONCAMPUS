import { useState, type FormEvent } from 'react'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, ShieldAlert } from 'lucide-react'
import { InfiniteList } from '../components/InfiniteList.tsx'
import { Modal } from '../components/Modal.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { formatFullDate, formatRelativeTime } from '../lib/format.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'
import type { ReportStatus, ResolveAction } from '../types.ts'

type ModTab = ReportStatus | 'actions'

export function ModerationPage() {
  const queryClient = useQueryClient()
  const toast = useToast()

  const [tab, setTab] = useState<ModTab>('open')
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null)
  const [action, setAction] = useState<ResolveAction>('dismiss')
  const [suspendDays, setSuspendDays] = useState('7')
  const [note, setNote] = useState('')
  const [resolving, setResolving] = useState(false)

  const reportsQuery = useInfiniteQuery({
    queryKey: queryKeys.modReports(tab === 'actions' ? 'open' : tab),
    queryFn: ({ pageParam }) => api.getModReports(tab === 'actions' ? 'open' : tab, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: tab !== 'actions',
  })

  const actionsQuery = useInfiniteQuery({
    queryKey: queryKeys.modActions,
    queryFn: ({ pageParam }) => api.getModActions(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: tab === 'actions',
  })

  const detailQuery = useQuery({
    queryKey: queryKeys.modReport(selectedReportId ?? ''),
    queryFn: () => api.getModReport(selectedReportId!),
    enabled: Boolean(selectedReportId),
  })

  const reports = reportsQuery.data?.pages.flatMap((p) => p.items) ?? []
  const actions = actionsQuery.data?.pages.flatMap((p) => p.items) ?? []

  const handleResolve = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedReportId) return
    setResolving(true)
    try {
      await api.resolveModReport(selectedReportId, {
        action,
        note: note.trim() || undefined,
        suspendDays: action === 'suspend_user' ? Number(suspendDays) || 7 : undefined,
      })
      toast.success('Report resolved')
      setSelectedReportId(null)
      setNote('')
      setAction('dismiss')
      void queryClient.invalidateQueries({ queryKey: ['mod'] })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not resolve report.'))
    } finally {
      setResolving(false)
    }
  }

  const handleRestorePost = async (postId: string) => {
    try {
      await api.restoreModPost(postId)
      toast.success('Post restored')
      void queryClient.invalidateQueries({ queryKey: ['mod'] })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not restore post.'))
    }
  }

  const handleUnbanUser = async (userId: string) => {
    try {
      await api.unbanModUser(userId)
      toast.success('User unbanned')
      void queryClient.invalidateQueries({ queryKey: ['mod'] })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not unban user.'))
    }
  }

  return (
    <div>
      <header
        className="hc-glass sticky top-0 z-20 border-b"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-2 px-4 py-3">
          <ShieldAlert className="h-5 w-5" style={{ color: 'var(--color-btn-primary)' }} aria-hidden="true" />
          <h1 className="text-lg font-bold">Moderation</h1>
        </div>
        <div className="grid grid-cols-4" role="tablist" aria-label="Moderation queue">
          {(
            [
              { id: 'open', label: 'Open' },
              { id: 'actioned', label: 'Actioned' },
              { id: 'dismissed', label: 'Dismissed' },
              { id: 'actions', label: 'Audit log' },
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
                className="relative py-3 text-center text-xs font-semibold sm:text-sm hc-hover"
                style={{ color: active ? 'var(--color-text)' : 'var(--color-muted)' }}
              >
                {t.label}
                {active && (
                  <span
                    className="absolute bottom-0 left-1/2 h-0.5 w-12 -translate-x-1/2 rounded-full"
                    style={{ backgroundColor: 'var(--color-btn-primary)' }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </header>

      {tab === 'actions' ? (
        <InfiniteList
          hasNextPage={Boolean(actionsQuery.hasNextPage)}
          isFetchingNextPage={actionsQuery.isFetchingNextPage}
          fetchNextPage={() => void actionsQuery.fetchNextPage()}
          isLoading={actionsQuery.isLoading}
          isError={actionsQuery.isError}
          errorMessage={actionsQuery.error ? getErrorMessage(actionsQuery.error) : undefined}
          onRetry={() => void actionsQuery.refetch()}
          isEmpty={actions.length === 0}
          emptyState={
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              No moderation actions logged yet.
            </p>
          }
        >
          {actions.map((a) => (
            <div
              key={a.id}
              className="border-b px-4 py-3 text-sm"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  @{a.moderator.handle} · <span style={{ color: 'var(--color-link)' }}>{a.action}</span>
                </span>
                <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  {formatRelativeTime(a.createdAt)}
                </span>
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
                Target: {a.targetType} ({a.targetId})
              </div>
              {a.note && <p className="mt-1 text-xs">{a.note}</p>}
            </div>
          ))}
        </InfiniteList>
      ) : (
        <InfiniteList
          hasNextPage={Boolean(reportsQuery.hasNextPage)}
          isFetchingNextPage={reportsQuery.isFetchingNextPage}
          fetchNextPage={() => void reportsQuery.fetchNextPage()}
          isLoading={reportsQuery.isLoading}
          isError={reportsQuery.isError}
          errorMessage={reportsQuery.error ? getErrorMessage(reportsQuery.error) : undefined}
          onRetry={() => void reportsQuery.refetch()}
          isEmpty={reports.length === 0}
          emptyState={
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              No {tab} reports.
            </p>
          }
        >
          {reports.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedReportId(r.id)}
              className="block w-full border-b px-4 py-3.5 text-left hc-hover"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">
                  {r.targetType.toUpperCase()} · {r.reason}
                </span>
                <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  {formatRelativeTime(r.createdAt)}
                </span>
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
                Reported by @{r.reporter.handle}
              </div>
              {r.details && <p className="mt-1 line-clamp-2 text-xs">{r.details}</p>}
            </button>
          ))}
        </InfiniteList>
      )}

      {/* Report Detail Modal */}
      <Modal
        open={Boolean(selectedReportId)}
        onClose={() => setSelectedReportId(null)}
        title="Report detail"
        maxWidthClass="max-w-xl"
      >
        {detailQuery.isLoading ? (
          <div className="flex justify-center py-8" style={{ color: 'var(--color-muted)' }}>
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : detailQuery.isError || !detailQuery.data ? (
          <p className="text-sm" style={{ color: 'var(--color-danger)' }}>
            {detailQuery.error ? getErrorMessage(detailQuery.error) : 'Could not load report.'}
          </p>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">
                {detailQuery.data.targetType.toUpperCase()} — {detailQuery.data.reason}
              </span>
              <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                {formatFullDate(detailQuery.data.createdAt)}
              </span>
            </div>

            <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Reporter: @{detailQuery.data.reporter.handle} · Status: {detailQuery.data.status}
            </div>

            {detailQuery.data.details && (
              <div
                className="rounded-xl border p-3 text-sm"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <div className="mb-1 text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>
                  Reporter details
                </div>
                {detailQuery.data.details}
              </div>
            )}

            {/* Target preview */}
            {detailQuery.data.target.post && (
              <div
                className="rounded-xl border p-3 space-y-1.5"
                style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-hover)' }}
              >
                <div className="text-xs font-semibold">
                  Reported Post by @{detailQuery.data.target.post.author.handle}
                </div>
                <p className="whitespace-pre-wrap">{detailQuery.data.target.post.body || '(no text)'}</p>
                {detailQuery.data.target.post.deleted && (
                  <button
                    type="button"
                    onClick={() => handleRestorePost(detailQuery.data!.target.post!.id)}
                    className="hc-btn-secondary mt-2 px-3 py-1 text-xs"
                  >
                    Restore post
                  </button>
                )}
              </div>
            )}

            {detailQuery.data.target.user && (
              <div
                className="rounded-xl border p-3 flex items-center justify-between"
                style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-hover)' }}
              >
                <div>
                  <div className="font-semibold">{detailQuery.data.target.user.displayName}</div>
                  <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
                    @{detailQuery.data.target.user.handle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnbanUser(detailQuery.data!.target.user!.id)}
                  className="hc-btn-secondary px-3 py-1 text-xs"
                >
                  Unban user
                </button>
              </div>
            )}

            {detailQuery.data.target.message && (
              <div
                className="rounded-xl border p-3 space-y-1"
                style={{ borderColor: 'var(--color-warning)', backgroundColor: 'var(--color-warning-soft)' }}
              >
                <div className="text-xs font-semibold">
                  Reported DM from @{detailQuery.data.target.message.sender.handle} (access audit-logged)
                </div>
                <p className="whitespace-pre-wrap">{detailQuery.data.target.message.body}</p>
              </div>
            )}

            {detailQuery.data.status === 'open' && (
              <form
                onSubmit={handleResolve}
                className="space-y-3 border-t pt-4"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <div>
                  <label htmlFor="mod-action" className="mb-1 block text-xs font-semibold">
                    Resolution action
                  </label>
                  <select
                    id="mod-action"
                    value={action}
                    onChange={(e) => setAction(e.target.value as ResolveAction)}
                    className="hc-input text-sm"
                  >
                    <option value="dismiss">Dismiss report</option>
                    <option value="remove_content">Remove content</option>
                    <option value="suspend_user">Suspend user</option>
                    <option value="ban_user">Ban user permanently</option>
                  </select>
                </div>

                {action === 'suspend_user' && (
                  <div>
                    <label htmlFor="mod-days" className="mb-1 block text-xs font-semibold">
                      Suspension duration (days)
                    </label>
                    <input
                      id="mod-days"
                      type="number"
                      min={1}
                      max={365}
                      value={suspendDays}
                      onChange={(e) => setSuspendDays(e.target.value)}
                      className="hc-input text-sm"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="mod-note" className="mb-1 block text-xs font-semibold">
                    Audit note (optional)
                  </label>
                  <textarea
                    id="mod-note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="hc-input resize-none text-sm"
                    placeholder="Reason for this decision..."
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedReportId(null)}
                    className="hc-btn-ghost text-sm"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={resolving} className="hc-btn-primary text-sm">
                    {resolving ? 'Saving...' : 'Resolve report'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
