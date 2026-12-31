# HayonCampus Community API (v1)

Single source of truth shared by `server/` (Rust) and `web/` (React).

- Base path: `/api`. In development, Vite proxies `/api` to `http://localhost:8080`.
- JSON uses **camelCase**. Timestamps are RFC 3339 strings. IDs are UUID strings.
- Auth: an opaque session cookie `hc_session` (`HttpOnly`, `SameSite=Lax`, `Secure` in production). The browser must send `credentials: 'include'`.
- CSRF: on non-GET requests the server rejects any `Origin` that isn't in `ALLOWED_ORIGINS`.
- Pagination: `?cursor=<opaque>` returns `Page<T> = { items: T[], nextCursor: string | null }`.
- Errors: `{ "error": { "code": string, "message": string } }`

| HTTP | code | Meaning |
|---|---|---|
| 401 | `unauthorized` | Not logged in or session expired |
| 403 | `email_unverified` | Must verify email first |
| 403 | `student_unverified` | Must complete student verification first |
| 403 | `suspended` | Account suspended or banned |
| 403 | `forbidden` | Not allowed (e.g. blocked, not a moderator) |
| 404 | `not_found` | |
| 409 | `conflict` | e.g. handle or email taken |
| 422 | `validation` | Bad input; `message` is human readable |
| 429 | `rate_limited` | Slow down |

**Gating:** every endpoint under *Users, Posts, Feeds, Discovery, Notifications, DMs, Reports and Media* requires a session with a verified email **and** a verified student (moderators and admins are exempt). Unverified users can only use *Auth* and *Verification*.

## Limits

| Field | Rule |
|---|---|
| handle | 3 to 20 chars, `[A-Za-z0-9_]`, case-insensitive unique, reserved words blocked |
| displayName | 1 to 50 chars |
| bio | at most 160 chars |
| password | 10 to 128 chars |
| post body | at most 500 chars (may be empty if the post has media or is a quote) |
| post media | at most 4 images; JPEG/PNG/WebP/GIF, each at most 8 MB. Re-encoded server-side, all metadata (EXIF/GPS) stripped |
| message body | 1 to 2000 chars |

## Shapes

```ts
type Role = 'user' | 'moderator' | 'admin'

type Me = {
  id: string; handle: string; displayName: string; bio: string
  avatarUrl: string | null; bannerUrl: string | null
  email: string                 // only ever returned to the account owner
  emailVerified: boolean; studentVerified: boolean
  role: Role; createdAt: string
}

type UserSummary = { id: string; handle: string; displayName: string; avatarUrl: string | null; verified: boolean }

type UserListItem = UserSummary & { bio: string; isFollowing: boolean }

type PublicUser = UserSummary & {
  bio: string; bannerUrl: string | null; createdAt: string
  followersCount: number; followingCount: number; postsCount: number
  isSelf: boolean; isFollowing: boolean; followsYou: boolean; isBlocked: boolean; isMuted: boolean
}

type Media = { id: string; url: string; width: number; height: number; alt: string }

type Post = {
  id: string; author: UserSummary; body: string; media: Media[]
  createdAt: string
  replyToId: string | null
  replyToHandle: string | null      // handle of the author being replied to
  quote: Post | null                // one level deep; quote.quote is always null
  likeCount: number; replyCount: number; repostCount: number
  likedByMe: boolean; repostedByMe: boolean
  deleted: boolean                  // true: show "This post is unavailable" placeholder (body/media empty)
}

type FeedItem = { post: Post; repostedBy: UserSummary | null }

type Notification = {
  id: string
  kind: 'like' | 'reply' | 'repost' | 'quote' | 'follow' | 'mention'
  actor: UserSummary; post: Post | null; createdAt: string; read: boolean
}

type Conversation = {
  id: string; other: UserSummary
  lastMessage: { body: string; senderId: string; createdAt: string } | null
  unread: boolean; updatedAt: string
}

type Message = { id: string; conversationId: string; senderId: string; body: string; createdAt: string }

type TrendingTag = { tag: string; postCount: number }   // tag without '#', lowercase

type ReportReason = 'spam' | 'harassment' | 'hate' | 'violence' | 'sexual' | 'self_harm' | 'impersonation' | 'privacy' | 'other'

type Report = {
  id: string; targetType: 'post' | 'user' | 'message'; targetId: string
  reason: ReportReason; details: string; status: 'open' | 'actioned' | 'dismissed'
  createdAt: string; reporter: UserSummary
  target: { post?: Post; user?: UserSummary; message?: { id: string; body: string; createdAt: string; sender: UserSummary } }
  // target.message is ONLY included by GET /mod/reports/{id} (access is audit-logged), never in the list
}

type ModAction = { id: string; moderator: UserSummary; action: string; targetType: string; targetId: string; note: string; createdAt: string }
```

## Auth

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/auth/signup` | `{ email, password, handle, displayName, ageConfirmed: true, acceptTerms: true }` | `201 Me` (sets cookie, emails a 6-digit code) |
| POST | `/auth/login` | `{ email, password }` | `Me` |
| POST | `/auth/logout` | | `204` |
| GET | `/auth/me` | | `Me` or `401` |
| POST | `/auth/email/verify` | `{ code }` | `Me` |
| POST | `/auth/email/resend` | | `204` |
| POST | `/auth/password/forgot` | `{ email }` | `204` (always, to avoid account enumeration) |
| POST | `/auth/password/reset` | `{ email, code, newPassword }` | `204` (all sessions revoked) |
| POST | `/auth/password/change` | `{ currentPassword, newPassword }` | `204` |
| DELETE | `/auth/account` | `{ password }` | `204` (PII erased, posts anonymised) |
| GET | `/handles/available?handle=` | | `{ available: boolean, reason: string \| null }` (no session needed) |

Minimum age is **16**. `ageConfirmed` must be `true`. Date of birth is never collected.

## Student verification (SheerID)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/verification` | | `{ status: 'none'\|'pending'\|'success'\|'rejected'\|'error', mode: 'mock'\|'sheerid' }` |
| POST | `/verification/start` | | `{ redirectUrl: string }`: navigate the browser there |
| POST | `/verification/refresh` | | same as `GET /verification` (re-checks with the provider) |
| POST | `/verification/mock/complete` | `{ trackingId, outcome: 'success'\|'rejected' }` | same as `GET /verification` (**mock mode only**) |
| POST | `/webhooks/sheerid` | SheerID webhook | `204` (server-to-server) |

In mock mode `redirectUrl` is `/verify/mock?trackingId=...` (a page in the web app that simulates SheerID). In SheerID mode it is SheerID's hosted form, which sends the user back to `/verify/return`.

## Users and profiles

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/users/{handle}` | | `PublicUser` |
| PATCH | `/me/profile` | `{ displayName?, bio? }` | `Me` |
| POST | `/me/avatar` / `/me/banner` | multipart `file` | `Me` |
| DELETE | `/me/avatar` / `/me/banner` | | `Me` |
| POST / DELETE | `/users/{handle}/follow` | | `{ isFollowing, followersCount }` |
| POST / DELETE | `/users/{handle}/block` | | `{ isBlocked }` (blocking also removes follows both ways) |
| POST / DELETE | `/users/{handle}/mute` | | `{ isMuted }` |
| GET | `/users/{handle}/followers` | `?cursor` | `Page<UserListItem>` |
| GET | `/users/{handle}/following` | `?cursor` | `Page<UserListItem>` |
| GET | `/users/{handle}/posts` | `?cursor` | `Page<FeedItem>` (posts and reposts, no replies) |
| GET | `/users/{handle}/replies` | `?cursor` | `Page<FeedItem>` |
| GET | `/me/likes` | `?cursor` | `Page<FeedItem>` (likes are private; only your own) |
| GET | `/me/blocks` / `/me/mutes` | `?cursor` | `Page<UserSummary>` |
| GET | `/suggestions` | | `UserListItem[]` (who to follow, max 5) |

Blocking is mutual: if either user blocks the other, neither sees the other's profile or posts, and they can't follow, reply, quote or DM each other. Muting only hides the muted user from the muter's feeds and notifications.

## Posts

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/media` | multipart `file`, optional `alt` | `Media` (unattached until used in a post; owner only) |
| POST | `/posts` | `{ body, mediaIds?: string[], replyToId?: string, quoteOfId?: string }` | `201 Post` |
| GET | `/posts/{id}` | | `Post` |
| GET | `/posts/{id}/ancestors` | | `Post[]` (oldest first: the chain this post replies to) |
| GET | `/posts/{id}/replies` | `?cursor` | `Page<Post>` |
| DELETE | `/posts/{id}` | | `204` (author only) |
| POST / DELETE | `/posts/{id}/like` | | `{ liked, likeCount }` |
| POST / DELETE | `/posts/{id}/repost` | | `{ reposted, repostCount }` |

`#hashtags` and `@mentions` are parsed from `body` by the server. Mentions notify the mentioned user, unless a block or mute applies.

## Feeds and discovery

| Method | Path | Response |
|---|---|---|
| GET | `/feed/home?cursor` | `Page<FeedItem>`: you plus people you follow, newest first |
| GET | `/feed/foryou?cursor` | `Page<FeedItem>`: recent posts from all students, ranked by engagement and recency |
| GET | `/trending` | `TrendingTag[]` (top 10, last 24 h) |
| GET | `/hashtags/{tag}/posts?cursor` | `Page<FeedItem>` |
| GET | `/search?q=&type=posts\|users\|tags&cursor` | `Page<FeedItem>` \| `Page<UserListItem>` \| `Page<TrendingTag>` |

## Notifications

| Method | Path | Response |
|---|---|---|
| GET | `/notifications?cursor` | `Page<Notification>` |
| GET | `/notifications/unread-count` | `{ count }` |
| POST | `/notifications/read-all` | `204` |

## Direct messages

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/conversations?cursor` | | `Page<Conversation>` (most recent first) |
| POST | `/conversations` | `{ handle }` | `Conversation` (get or create a 1:1) |
| GET | `/conversations/{id}/messages?cursor` | | `Page<Message>` (**newest first**) |
| POST | `/conversations/{id}/messages` | `{ body }` | `201 Message` |
| POST | `/conversations/{id}/read` | | `204` |
| GET | `/messages/unread-count` | | `{ count }` (conversations with unread messages) |

## Realtime

`GET /api/ws` upgrades to a WebSocket (authenticated by cookie). Server-to-client events:

```ts
{ type: 'notification', notification: Notification }
{ type: 'message', message: Message }
```

The client should reconnect with backoff, and refetch unread counts on reconnect.

## Reports and moderation

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/reports` | `{ targetType, targetId, reason, details? }` | `201` (a message can only be reported by a participant) |
| GET | `/mod/reports?status=open\|actioned\|dismissed&cursor` | | `Page<Report>` |
| GET | `/mod/reports/{id}` | | `Report` (includes reported message body; logged) |
| POST | `/mod/reports/{id}/resolve` | `{ action: 'dismiss'\|'remove_content'\|'suspend_user'\|'ban_user', note?, suspendDays? }` | `204` |
| POST | `/mod/posts/{id}/restore` | | `204` |
| POST | `/mod/users/{id}/unban` | | `204` |
| GET | `/mod/actions?cursor` | | `Page<ModAction>` (audit log) |

`/mod/*` requires role `moderator` or `admin`.

## Media

`GET /api/media/{key}` serves images and **requires a verified session**: images are visible only to verified students. Every `avatarUrl`, `bannerUrl` and `Media.url` is a path of this form.
