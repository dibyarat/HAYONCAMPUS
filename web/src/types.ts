// Mirrors docs/API.md (HayonCampus Community API v1) exactly.

export type Role = 'user' | 'moderator' | 'admin'

export type Me = {
  id: string
  handle: string
  displayName: string
  bio: string
  avatarUrl: string | null
  bannerUrl: string | null
  /** Only ever returned to the account owner. Never display publicly. */
  email: string
  emailVerified: boolean
  studentVerified: boolean
  role: Role
  createdAt: string
}

export type UserSummary = {
  id: string
  handle: string
  displayName: string
  avatarUrl: string | null
  verified: boolean
}

export type UserListItem = UserSummary & { bio: string; isFollowing: boolean }

export type PublicUser = UserSummary & {
  bio: string
  bannerUrl: string | null
  createdAt: string
  followersCount: number
  followingCount: number
  postsCount: number
  isSelf: boolean
  isFollowing: boolean
  followsYou: boolean
  isBlocked: boolean
  isMuted: boolean
}

export type Media = { id: string; url: string; width: number; height: number; alt: string }

export type Post = {
  id: string
  author: UserSummary
  body: string
  media: Media[]
  createdAt: string
  replyToId: string | null
  /** Handle of the author being replied to. */
  replyToHandle: string | null
  /** One level deep; quote.quote is always null. */
  quote: Post | null
  likeCount: number
  replyCount: number
  repostCount: number
  likedByMe: boolean
  repostedByMe: boolean
  /** true: show "This post is unavailable" placeholder (body/media empty). */
  deleted: boolean
}

export type FeedItem = { post: Post; repostedBy: UserSummary | null }

export type NotificationKind = 'like' | 'reply' | 'repost' | 'quote' | 'follow' | 'mention'

export type Notification = {
  id: string
  kind: NotificationKind
  actor: UserSummary
  post: Post | null
  createdAt: string
  read: boolean
}

export type Conversation = {
  id: string
  other: UserSummary
  lastMessage: { body: string; senderId: string; createdAt: string } | null
  unread: boolean
  updatedAt: string
}

export type Message = {
  id: string
  conversationId: string
  senderId: string
  body: string
  createdAt: string
}

/** tag without '#', lowercase */
export type TrendingTag = { tag: string; postCount: number }

export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'hate'
  | 'violence'
  | 'sexual'
  | 'self_harm'
  | 'impersonation'
  | 'privacy'
  | 'other'

export type ReportTargetType = 'post' | 'user' | 'message'
export type ReportStatus = 'open' | 'actioned' | 'dismissed'

export type Report = {
  id: string
  targetType: ReportTargetType
  targetId: string
  reason: ReportReason
  details: string
  status: ReportStatus
  createdAt: string
  reporter: UserSummary
  target: {
    post?: Post
    user?: UserSummary
    /** ONLY included by GET /mod/reports/{id} (access is audit-logged), never in the list. */
    message?: { id: string; body: string; createdAt: string; sender: UserSummary }
  }
}

export type ModAction = {
  id: string
  moderator: UserSummary
  action: string
  targetType: string
  targetId: string
  note: string
  createdAt: string
}

export type ResolveAction = 'dismiss' | 'remove_content' | 'suspend_user' | 'ban_user'

export type Page<T> = { items: T[]; nextCursor: string | null }

export type ErrorCode =
  | 'unauthorized'
  | 'email_unverified'
  | 'student_unverified'
  | 'suspended'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'validation'
  | 'rate_limited'

export type VerificationStatus = 'none' | 'pending' | 'success' | 'rejected' | 'error'
export type Verification = { status: VerificationStatus; mode: 'mock' | 'sheerid' }

export type SearchType = 'posts' | 'users' | 'tags'

export type WsEvent =
  | { type: 'notification'; notification: Notification }
  | { type: 'message'; message: Message }

export type HandleAvailability = { available: boolean; reason: string | null }

export const LIMITS = {
  handleMin: 3,
  handleMax: 20,
  displayNameMax: 50,
  bioMax: 160,
  passwordMin: 10,
  passwordMax: 128,
  postBodyMax: 500,
  postMediaMax: 4,
  mediaBytesMax: 8 * 1024 * 1024,
  messageMax: 2000,
} as const

export const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const

export const REPORT_REASONS: { value: ReportReason; label: string; hint: string }[] = [
  { value: 'spam', label: 'Spam', hint: 'Misleading, repetitive or commercial content' },
  { value: 'harassment', label: 'Harassment or bullying', hint: 'Targeting or intimidating someone' },
  { value: 'hate', label: 'Hateful conduct', hint: 'Attacks based on identity or protected traits' },
  { value: 'violence', label: 'Violence or threats', hint: 'Threatening or glorifying violence' },
  { value: 'sexual', label: 'Sexual content', hint: 'Explicit or non-consensual sexual content' },
  { value: 'self_harm', label: 'Self-harm or suicide', hint: 'Promoting or encouraging self-harm' },
  { value: 'impersonation', label: 'Impersonation', hint: 'Pretending to be someone else' },
  { value: 'privacy', label: 'Private information', hint: 'Sharing someone’s identity, college or personal details' },
  { value: 'other', label: 'Something else', hint: 'Tell us more in the details box' },
]
