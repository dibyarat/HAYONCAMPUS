import type {
  Conversation,
  ErrorCode,
  FeedItem,
  HandleAvailability,
  Me,
  Media,
  Message,
  ModAction,
  Notification,
  Page,
  Post,
  PublicUser,
  Report,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  ResolveAction,
  TrendingTag,
  UserListItem,
  UserSummary,
  Verification,
} from '../types.ts'

export class ApiError extends Error {
  status: number
  code: ErrorCode | string

  constructor(status: number, code: ErrorCode | string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

type GlobalErrorHandler = (err: ApiError) => void
let globalErrorHandler: GlobalErrorHandler | null = null

export function setApiErrorHandler(handler: GlobalErrorHandler | null) {
  globalErrorHandler = handler
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  formData?: FormData
  skipGlobalError?: boolean
  signal?: AbortSignal
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, formData, skipGlobalError = false, signal } = options
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  let fetchBody: BodyInit | undefined
  if (formData) {
    fetchBody = formData
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    fetchBody = JSON.stringify(body)
  }

  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    headers,
    body: fetchBody,
    signal,
  })

  if (res.status === 204) {
    return undefined as T
  }

  let data: unknown = null
  const contentType = res.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    try {
      data = await res.json()
    } catch {
      data = null
    }
  }

  if (!res.ok) {
    const errPayload = (data as { error?: { code?: string; message?: string } } | null)?.error
    const code = errPayload?.code ?? (res.status === 401 ? 'unauthorized' : 'unknown')
    const message = errPayload?.message ?? defaultErrorMessage(res.status)
    const apiErr = new ApiError(res.status, code, message)
    if (!skipGlobalError && globalErrorHandler) {
      globalErrorHandler(apiErr)
    }
    throw apiErr
  }

  return data as T
}

function defaultErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return 'Please log in to continue.'
    case 403:
      return 'You do not have permission to perform this action.'
    case 404:
      return 'We could not find what you were looking for.'
    case 409:
      return 'That value is already taken.'
    case 429:
      return 'Too many requests. Please slow down and try again.'
    default:
      return 'Something went wrong. Please try again.'
  }
}

function withCursor(path: string, cursor?: string | null): string {
  if (!cursor) return path
  const sep = path.includes('?') ? '&' : '?'
  return `${path}${sep}cursor=${encodeURIComponent(cursor)}`
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

// ---------------- Auth ----------------

export const api = {
  // Auth
  getMe: () => request<Me>('/auth/me', { skipGlobalError: true }),
  signup: (payload: {
    email: string
    password: string
    handle: string
    displayName: string
    ageConfirmed: true
    acceptTerms: true
  }) => request<Me>('/auth/signup', { method: 'POST', body: payload, skipGlobalError: true }),
  login: (payload: { email: string; password: string }) =>
    request<Me>('/auth/login', { method: 'POST', body: payload, skipGlobalError: true }),
  logout: () => request<void>('/auth/logout', { method: 'POST', skipGlobalError: true }),
  verifyEmail: (code: string) =>
    request<Me>('/auth/email/verify', { method: 'POST', body: { code }, skipGlobalError: true }),
  resendEmail: () =>
    request<void>('/auth/email/resend', { method: 'POST', skipGlobalError: true }),
  forgotPassword: (email: string) =>
    request<void>('/auth/password/forgot', { method: 'POST', body: { email }, skipGlobalError: true }),
  resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
    request<void>('/auth/password/reset', { method: 'POST', body: payload, skipGlobalError: true }),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<void>('/auth/password/change', { method: 'POST', body: payload }),
  deleteAccount: (password: string) =>
    request<void>('/auth/account', { method: 'DELETE', body: { password } }),
  checkHandleAvailable: (handle: string, signal?: AbortSignal) =>
    request<HandleAvailability>(`/handles/available?handle=${encodeURIComponent(handle)}`, {
      skipGlobalError: true,
      signal,
    }),

  // Verification (SheerID)
  getVerification: () => request<Verification>('/verification', { skipGlobalError: true }),
  startVerification: () =>
    request<{ redirectUrl: string }>('/verification/start', { method: 'POST', skipGlobalError: true }),
  refreshVerification: () =>
    request<Verification>('/verification/refresh', { method: 'POST', skipGlobalError: true }),
  completeMockVerification: (trackingId: string, outcome: 'success' | 'rejected') =>
    request<Verification>('/verification/mock/complete', {
      method: 'POST',
      body: { trackingId, outcome },
      skipGlobalError: true,
    }),

  // Users & profiles
  getUser: (handle: string) => request<PublicUser>(`/users/${encodeURIComponent(handle)}`),
  updateProfile: (payload: { displayName?: string; bio?: string }) =>
    request<Me>('/me/profile', { method: 'PATCH', body: payload }),
  uploadAvatar: (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return request<Me>('/me/avatar', { method: 'POST', formData: fd })
  },
  deleteAvatar: () => request<Me>('/me/avatar', { method: 'DELETE' }),
  uploadBanner: (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return request<Me>('/me/banner', { method: 'POST', formData: fd })
  },
  deleteBanner: () => request<Me>('/me/banner', { method: 'DELETE' }),
  followUser: (handle: string) =>
    request<{ isFollowing: boolean; followersCount: number }>(
      `/users/${encodeURIComponent(handle)}/follow`,
      { method: 'POST' },
    ),
  unfollowUser: (handle: string) =>
    request<{ isFollowing: boolean; followersCount: number }>(
      `/users/${encodeURIComponent(handle)}/follow`,
      { method: 'DELETE' },
    ),
  blockUser: (handle: string) =>
    request<{ isBlocked: boolean }>(`/users/${encodeURIComponent(handle)}/block`, {
      method: 'POST',
    }),
  unblockUser: (handle: string) =>
    request<{ isBlocked: boolean }>(`/users/${encodeURIComponent(handle)}/block`, {
      method: 'DELETE',
    }),
  muteUser: (handle: string) =>
    request<{ isMuted: boolean }>(`/users/${encodeURIComponent(handle)}/mute`, { method: 'POST' }),
  unmuteUser: (handle: string) =>
    request<{ isMuted: boolean }>(`/users/${encodeURIComponent(handle)}/mute`, {
      method: 'DELETE',
    }),
  getFollowers: (handle: string, cursor?: string | null) =>
    request<Page<UserListItem>>(withCursor(`/users/${encodeURIComponent(handle)}/followers`, cursor)),
  getFollowing: (handle: string, cursor?: string | null) =>
    request<Page<UserListItem>>(withCursor(`/users/${encodeURIComponent(handle)}/following`, cursor)),
  getUserPosts: (handle: string, cursor?: string | null) =>
    request<Page<FeedItem>>(withCursor(`/users/${encodeURIComponent(handle)}/posts`, cursor)),
  getUserReplies: (handle: string, cursor?: string | null) =>
    request<Page<FeedItem>>(withCursor(`/users/${encodeURIComponent(handle)}/replies`, cursor)),
  getMyLikes: (cursor?: string | null) =>
    request<Page<FeedItem>>(withCursor('/me/likes', cursor)),
  getMyBlocks: (cursor?: string | null) =>
    request<Page<UserSummary>>(withCursor('/me/blocks', cursor)),
  getMyMutes: (cursor?: string | null) =>
    request<Page<UserSummary>>(withCursor('/me/mutes', cursor)),
  getSuggestions: () => request<UserListItem[]>('/suggestions'),

  // Posts & media
  uploadMedia: (file: File, alt?: string) => {
    const fd = new FormData()
    fd.append('file', file)
    if (alt && alt.trim()) fd.append('alt', alt.trim())
    return request<Media>('/media', { method: 'POST', formData: fd })
  },
  createPost: (payload: {
    body: string
    mediaIds?: string[]
    replyToId?: string
    quoteOfId?: string
  }) => request<Post>('/posts', { method: 'POST', body: payload }),
  getPost: (id: string) => request<Post>(`/posts/${encodeURIComponent(id)}`),
  getPostAncestors: (id: string) => request<Post[]>(`/posts/${encodeURIComponent(id)}/ancestors`),
  getPostReplies: (id: string, cursor?: string | null) =>
    request<Page<Post>>(withCursor(`/posts/${encodeURIComponent(id)}/replies`, cursor)),
  deletePost: (id: string) => request<void>(`/posts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  likePost: (id: string) =>
    request<{ liked: boolean; likeCount: number }>(`/posts/${encodeURIComponent(id)}/like`, {
      method: 'POST',
    }),
  unlikePost: (id: string) =>
    request<{ liked: boolean; likeCount: number }>(`/posts/${encodeURIComponent(id)}/like`, {
      method: 'DELETE',
    }),
  repostPost: (id: string) =>
    request<{ reposted: boolean; repostCount: number }>(`/posts/${encodeURIComponent(id)}/repost`, {
      method: 'POST',
    }),
  unrepostPost: (id: string) =>
    request<{ reposted: boolean; repostCount: number }>(`/posts/${encodeURIComponent(id)}/repost`, {
      method: 'DELETE',
    }),

  // Feeds & discovery
  getHomeFeed: (cursor?: string | null) =>
    request<Page<FeedItem>>(withCursor('/feed/home', cursor)),
  getForYouFeed: (cursor?: string | null) =>
    request<Page<FeedItem>>(withCursor('/feed/foryou', cursor)),
  getTrending: () => request<TrendingTag[]>('/trending'),
  getHashtagPosts: (tag: string, cursor?: string | null) =>
    request<Page<FeedItem>>(withCursor(`/hashtags/${encodeURIComponent(tag)}/posts`, cursor)),
  searchPosts: (q: string, cursor?: string | null) =>
    request<Page<FeedItem>>(withCursor(`/search?q=${encodeURIComponent(q)}&type=posts`, cursor)),
  searchUsers: (q: string, cursor?: string | null) =>
    request<Page<UserListItem>>(withCursor(`/search?q=${encodeURIComponent(q)}&type=users`, cursor)),
  searchTags: (q: string, cursor?: string | null) =>
    request<Page<TrendingTag>>(withCursor(`/search?q=${encodeURIComponent(q)}&type=tags`, cursor)),

  // Notifications
  getNotifications: (cursor?: string | null) =>
    request<Page<Notification>>(withCursor('/notifications', cursor)),
  getUnreadNotificationsCount: () => request<{ count: number }>('/notifications/unread-count'),
  markAllNotificationsRead: () =>
    request<void>('/notifications/read-all', { method: 'POST' }),

  // Direct messages
  getConversations: (cursor?: string | null) =>
    request<Page<Conversation>>(withCursor('/conversations', cursor)),
  createOrGetConversation: (handle: string) =>
    request<Conversation>('/conversations', { method: 'POST', body: { handle } }),
  getMessages: (conversationId: string, cursor?: string | null) =>
    request<Page<Message>>(
      withCursor(`/conversations/${encodeURIComponent(conversationId)}/messages`, cursor),
    ),
  sendMessage: (conversationId: string, body: string) =>
    request<Message>(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: 'POST',
      body: { body },
    }),
  markConversationRead: (conversationId: string) =>
    request<void>(`/conversations/${encodeURIComponent(conversationId)}/read`, { method: 'POST' }),
  getUnreadMessagesCount: () => request<{ count: number }>('/messages/unread-count'),

  // Reports & moderation
  createReport: (payload: {
    targetType: ReportTargetType
    targetId: string
    reason: ReportReason
    details?: string
  }) => request<void>('/reports', { method: 'POST', body: payload }),
  getModReports: (status: ReportStatus, cursor?: string | null) =>
    request<Page<Report>>(withCursor(`/mod/reports?status=${encodeURIComponent(status)}`, cursor)),
  getModReport: (id: string) => request<Report>(`/mod/reports/${encodeURIComponent(id)}`),
  resolveModReport: (
    id: string,
    payload: { action: ResolveAction; note?: string; suspendDays?: number },
  ) =>
    request<void>(`/mod/reports/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
      body: payload,
    }),
  restoreModPost: (id: string) =>
    request<void>(`/mod/posts/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  unbanModUser: (id: string) =>
    request<void>(`/mod/users/${encodeURIComponent(id)}/unban`, { method: 'POST' }),
  getModActions: (cursor?: string | null) =>
    request<Page<ModAction>>(withCursor('/mod/actions', cursor)),
}
