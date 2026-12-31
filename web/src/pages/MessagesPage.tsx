import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { ArrowLeft, Flag, Loader2, MailPlus, Send } from 'lucide-react'
import { Avatar } from '../components/Avatar.tsx'
import { Modal } from '../components/Modal.tsx'
import { VerifiedBadge } from '../components/VerifiedBadge.tsx'
import { useAppModals } from '../components/appModalsContext.ts'
import { api, getErrorMessage } from '../lib/api.ts'
import { useMe } from '../lib/auth.ts'
import { formatRelativeTime } from '../lib/format.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'
import { LIMITS, type Message, type Page } from '../types.ts'

export function MessagesPage() {
  const { conversationId } = useParams()
  const navigate = useNavigate()
  const { data: me } = useMe()
  const queryClient = useQueryClient()
  const toast = useToast()
  const { openReport } = useAppModals()

  const [newModalOpen, setNewModalOpen] = useState(false)
  const [targetHandle, setTargetHandle] = useState('')
  const [startingConv, setStartingConv] = useState(false)

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const convsQuery = useInfiniteQuery({
    queryKey: queryKeys.conversations,
    queryFn: ({ pageParam }) => api.getConversations(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
  })

  const conversations = convsQuery.data?.pages.flatMap((p) => p.items) ?? []
  const activeConversation = conversations.find((c) => c.id === conversationId) ?? null

  const messagesQuery = useInfiniteQuery({
    queryKey: queryKeys.messages(conversationId ?? ''),
    queryFn: ({ pageParam }) => api.getMessages(conversationId!, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
    enabled: Boolean(conversationId),
  })

  // API returns messages newest first; reverse for chronological display
  const chronologicalMessages: Message[] = [
    ...(messagesQuery.data?.pages.flatMap((p) => p.items) ?? []),
  ].reverse()

  // Mark conversation read when opened or when new message arrives
  const lastMsgId = chronologicalMessages[chronologicalMessages.length - 1]?.id
  useEffect(() => {
    if (!conversationId) return
    void api
      .markConversationRead(conversationId)
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.unreadMessages })
        void queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
      })
      .catch(() => {})
  }, [conversationId, lastMsgId, queryClient])

  useEffect(() => {
    if (conversationId && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [conversationId, lastMsgId])

  const handleStartConversation = async (e: FormEvent) => {
    e.preventDefault()
    const clean = targetHandle.trim().replace(/^@/, '')
    if (!clean) return
    setStartingConv(true)
    try {
      const conv = await api.createOrGetConversation(clean)
      setNewModalOpen(false)
      setTargetHandle('')
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
      navigate(`/messages/${conv.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not start conversation.'))
    } finally {
      setStartingConv(false)
    }
  }

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    if (!conversationId) return
    const text = draft.trim()
    if (!text || sending) return
    setSending(true)
    try {
      const created = await api.sendMessage(conversationId, text)
      setDraft('')
      queryClient.setQueryData<InfiniteData<Page<Message>>>(
        queryKeys.messages(conversationId),
        (old) => {
          if (!old) return old
          const exists = old.pages.some((p) => p.items.some((m) => m.id === created.id))
          if (exists) return old
          const [first, ...rest] = old.pages
          if (!first) return old
          return {
            ...old,
            pages: [{ ...first, items: [created, ...first.items] }, ...rest],
          }
        },
      )
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not send message.'))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex h-[calc(100vh-56px)] flex-col md:h-screen">
      {/* Conversation List View (when no conversation selected) */}
      {!conversationId ? (
        <>
          <header
            className="hc-glass sticky top-0 z-20 flex items-center justify-between border-b px-4 py-3"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <h1 className="text-lg font-bold">Messages</h1>
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="hc-btn-primary px-3.5 py-1.5 text-xs"
            >
              <MailPlus className="h-4 w-4" />
              New message
            </button>
          </header>

          <div className="flex-1 overflow-y-auto">
            {convsQuery.isLoading ? (
              <div className="flex justify-center py-12" style={{ color: 'var(--color-muted)' }}>
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="px-4 py-16 text-center">
                <p className="text-base font-semibold">No conversations yet</p>
                <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
                  Start a private direct message with any verified student by @handle.
                </p>
                <button
                  type="button"
                  onClick={() => setNewModalOpen(true)}
                  className="hc-btn-primary mt-4 text-sm"
                >
                  Start a conversation
                </button>
              </div>
            ) : (
              <div>
                {conversations.map((c) => (
                  <Link
                    key={c.id}
                    to={`/messages/${c.id}`}
                    className="flex items-center gap-3 border-b px-4 py-3.5 hc-hover"
                    style={{
                      borderColor: 'var(--color-border)',
                      backgroundColor: c.unread ? 'var(--color-btn-primary-soft)' : undefined,
                    }}
                  >
                    <Avatar src={c.other.avatarUrl} name={c.other.displayName} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1">
                          <span className="truncate text-sm font-semibold">{c.other.displayName}</span>
                          <VerifiedBadge verified={c.other.verified} />
                          <span className="truncate text-xs" style={{ color: 'var(--color-muted)' }}>
                            @{c.other.handle}
                          </span>
                        </div>
                        <span className="shrink-0 text-xs" style={{ color: 'var(--color-muted)' }}>
                          {formatRelativeTime(c.updatedAt)}
                        </span>
                      </div>
                      <p
                        className="mt-0.5 truncate text-sm"
                        style={{
                          color: c.unread ? 'var(--color-text)' : 'var(--color-muted)',
                          fontWeight: c.unread ? 600 : 400,
                        }}
                      >
                        {c.lastMessage ? c.lastMessage.body : 'No messages yet'}
                      </p>
                    </div>
                    {c.unread && (
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: 'var(--color-btn-primary)' }}
                        aria-label="Unread conversation"
                      />
                    )}
                  </Link>
                ))}

                {convsQuery.hasNextPage && (
                  <div className="py-4 text-center">
                    <button
                      type="button"
                      onClick={() => void convsQuery.fetchNextPage()}
                      disabled={convsQuery.isFetchingNextPage}
                      className="hc-btn-secondary text-xs"
                    >
                      {convsQuery.isFetchingNextPage ? 'Loading...' : 'Load older conversations'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        /* Active Chat Pane */
        <>
          <header
            className="hc-glass sticky top-0 z-20 flex items-center gap-3 border-b px-4 py-3"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <button
              type="button"
              onClick={() => navigate('/messages')}
              aria-label="Back to messages"
              className="hc-btn-ghost p-1.5"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            {activeConversation ? (
              <Link
                to={`/${encodeURIComponent(activeConversation.other.handle)}`}
                className="flex min-w-0 items-center gap-2.5"
              >
                <Avatar
                  src={activeConversation.other.avatarUrl}
                  name={activeConversation.other.displayName}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-sm font-semibold">
                    <span className="truncate">{activeConversation.other.displayName}</span>
                    <VerifiedBadge verified={activeConversation.other.verified} />
                  </div>
                  <div className="truncate text-xs" style={{ color: 'var(--color-muted)' }}>
                    @{activeConversation.other.handle}
                  </div>
                </div>
              </Link>
            ) : (
              <h1 className="text-base font-bold">Conversation</h1>
            )}
          </header>

          <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
            {messagesQuery.hasNextPage && (
              <div className="pb-2 text-center">
                <button
                  type="button"
                  onClick={() => void messagesQuery.fetchNextPage()}
                  disabled={messagesQuery.isFetchingNextPage}
                  className="hc-btn-secondary px-3 py-1 text-xs"
                >
                  {messagesQuery.isFetchingNextPage ? 'Loading...' : 'Load earlier messages'}
                </button>
              </div>
            )}

            {messagesQuery.isLoading ? (
              <div className="flex justify-center py-12" style={{ color: 'var(--color-muted)' }}>
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : chronologicalMessages.length === 0 ? (
              <p className="py-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
                Say hello! Direct messages are private unless reported.
              </p>
            ) : (
              chronologicalMessages.map((msg) => {
                const mine = msg.senderId === me?.id
                return (
                  <div
                    key={msg.id}
                    className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex max-w-[82%] items-end gap-1.5">
                      {!mine && (
                        <button
                          type="button"
                          onClick={() =>
                            openReport({
                              targetType: 'message',
                              targetId: msg.id,
                              label: 'direct message',
                            })
                          }
                          aria-label="Report message"
                          title="Report message"
                          className="rounded p-1 opacity-0 transition-opacity hover:opacity-100 focus:opacity-100 group-hover:opacity-70"
                          style={{ color: 'var(--color-muted)' }}
                        >
                          <Flag className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <div
                        className="rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap break-words"
                        style={
                          mine
                            ? {
                                backgroundColor: 'var(--color-btn-primary)',
                                color: 'var(--color-btn-primary-text)',
                              }
                            : {
                                backgroundColor: 'var(--color-card)',
                                border: '1px solid var(--color-border)',
                                color: 'var(--color-text)',
                              }
                        }
                      >
                        {msg.body}
                      </div>
                    </div>
                    <span className="mt-1 px-1 text-[11px]" style={{ color: 'var(--color-muted)' }}>
                      {formatRelativeTime(msg.createdAt)}
                    </span>
                  </div>
                )
              })
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="flex items-end gap-2 border-t p-3"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-bg)' }}
          >
            <textarea
              rows={1}
              maxLength={LIMITS.messageMax}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void handleSend(e)
                }
              }}
              placeholder="Write a message..."
              aria-label="Message text"
              className="hc-input max-h-32 min-h-[42px] flex-1 resize-none py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              aria-label="Send message"
              className="hc-btn-primary h-[42px] w-[42px] shrink-0 rounded-full p-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </>
      )}

      {/* New Message Modal */}
      <Modal open={newModalOpen} onClose={() => setNewModalOpen(false)} title="New message">
        <form onSubmit={handleStartConversation} className="space-y-4">
          <div>
            <label htmlFor="new-dm-handle" className="mb-1 block text-sm font-medium">
              Student @handle
            </label>
            <input
              id="new-dm-handle"
              type="text"
              required
              value={targetHandle}
              onChange={(e) => setTargetHandle(e.target.value)}
              placeholder="@handle"
              className="hc-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewModalOpen(false)} className="hc-btn-ghost text-sm">
              Cancel
            </button>
            <button type="submit" disabled={startingConv} className="hc-btn-primary text-sm">
              {startingConv ? 'Opening...' : 'Start chat'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
