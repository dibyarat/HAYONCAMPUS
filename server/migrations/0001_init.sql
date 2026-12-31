-- HayonCampus community schema v1.
-- Privacy notes:
--   * email is stored encrypted (email_enc) and looked up via an HMAC blind index (email_hash).
--   * no real name, date of birth or college is stored anywhere.
--   * SheerID: only the provider verification id + status are stored.

create extension if not exists pg_trgm;

create table users (
    id                              uuid primary key,
    email_enc                       bytea not null,
    email_hash                      bytea not null unique,
    password_hash                   text not null,
    handle                          text not null,
    display_name                    text not null,
    bio                             text not null default '',
    avatar_key                      text,
    banner_key                      text,
    role                            text not null default 'user' check (role in ('user', 'moderator', 'admin')),
    status                          text not null default 'active' check (status in ('active', 'suspended', 'banned', 'deleted')),
    suspended_until                 timestamptz,
    email_verified_at               timestamptz,
    student_verified_at             timestamptz,
    student_verification_expires_at timestamptz,
    age_confirmed_at                timestamptz not null,
    terms_accepted_at               timestamptz not null,
    created_at                      timestamptz not null default now(),
    updated_at                      timestamptz not null default now()
);
create unique index users_handle_lower_idx on users (lower(handle));
create index users_handle_trgm_idx on users using gin (lower(handle) gin_trgm_ops);
create index users_display_name_trgm_idx on users using gin (lower(display_name) gin_trgm_ops);

create table sessions (
    id           uuid primary key,
    user_id      uuid not null references users (id) on delete cascade,
    token_hash   bytea not null unique,
    created_at   timestamptz not null default now(),
    last_seen_at timestamptz not null default now(),
    expires_at   timestamptz not null
);
create index sessions_user_idx on sessions (user_id);

create table email_codes (
    id          uuid primary key,
    user_id     uuid not null references users (id) on delete cascade,
    purpose     text not null check (purpose in ('verify_email', 'reset_password')),
    code_hash   bytea not null,
    attempts    int not null default 0,
    expires_at  timestamptz not null,
    consumed_at timestamptz,
    created_at  timestamptz not null default now()
);
create index email_codes_user_purpose_idx on email_codes (user_id, purpose, created_at desc);

create table student_verifications (
    id                       uuid primary key,
    user_id                  uuid not null references users (id) on delete cascade,
    provider                 text not null check (provider in ('mock', 'sheerid')),
    tracking_id              text not null unique,
    provider_verification_id text unique,
    status                   text not null default 'pending' check (status in ('pending', 'success', 'rejected', 'error')),
    created_at               timestamptz not null default now(),
    updated_at               timestamptz not null default now()
);
create index student_verifications_user_idx on student_verifications (user_id, created_at desc);

create table follows (
    follower_id uuid not null references users (id) on delete cascade,
    followee_id uuid not null references users (id) on delete cascade,
    created_at  timestamptz not null default now(),
    primary key (follower_id, followee_id),
    check (follower_id <> followee_id)
);
create index follows_followee_idx on follows (followee_id, created_at desc);

create table blocks (
    blocker_id uuid not null references users (id) on delete cascade,
    blocked_id uuid not null references users (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (blocker_id, blocked_id),
    check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on blocks (blocked_id);

create table mutes (
    muter_id   uuid not null references users (id) on delete cascade,
    muted_id   uuid not null references users (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (muter_id, muted_id),
    check (muter_id <> muted_id)
);

create table posts (
    id           uuid primary key,
    author_id    uuid not null references users (id) on delete cascade,
    body         text not null default '',
    reply_to_id  uuid references posts (id) on delete set null,
    root_id      uuid references posts (id) on delete set null,
    repost_of_id uuid references posts (id) on delete cascade,
    quote_of_id  uuid references posts (id) on delete set null,
    like_count   int not null default 0,
    reply_count  int not null default 0,
    repost_count int not null default 0,
    created_at   timestamptz not null default now(),
    deleted_at   timestamptz,
    removed_at   timestamptz,
    search       tsvector generated always as (to_tsvector('simple', body)) stored
);
create index posts_author_created_idx on posts (author_id, created_at desc, id desc);
create index posts_created_idx on posts (created_at desc, id desc);
create index posts_reply_to_idx on posts (reply_to_id, created_at);
create index posts_search_idx on posts using gin (search);
create unique index posts_one_repost_idx on posts (author_id, repost_of_id)
    where repost_of_id is not null and deleted_at is null;

create table media (
    id          uuid primary key,
    owner_id    uuid not null references users (id) on delete cascade,
    post_id     uuid references posts (id) on delete cascade,
    storage_key text not null unique,
    width       int not null,
    height      int not null,
    alt         text not null default '',
    position    int not null default 0,
    created_at  timestamptz not null default now()
);
create index media_post_idx on media (post_id, position);

create table likes (
    user_id    uuid not null references users (id) on delete cascade,
    post_id    uuid not null references posts (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_id, post_id)
);
create index likes_post_idx on likes (post_id);
create index likes_user_created_idx on likes (user_id, created_at desc);

create table hashtags (
    id         uuid primary key,
    tag        text not null unique,
    created_at timestamptz not null default now()
);
create index hashtags_tag_trgm_idx on hashtags using gin (tag gin_trgm_ops);

create table post_hashtags (
    post_id    uuid not null references posts (id) on delete cascade,
    hashtag_id uuid not null references hashtags (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (post_id, hashtag_id)
);
create index post_hashtags_tag_created_idx on post_hashtags (hashtag_id, created_at desc);

create table conversations (
    id              uuid primary key,
    pair_key        text not null unique,
    created_at      timestamptz not null default now(),
    last_message_at timestamptz not null default now()
);

create table conversation_members (
    conversation_id uuid not null references conversations (id) on delete cascade,
    user_id         uuid not null references users (id) on delete cascade,
    last_read_at    timestamptz not null default to_timestamp(0),
    primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on conversation_members (user_id);

create table messages (
    id              uuid primary key,
    conversation_id uuid not null references conversations (id) on delete cascade,
    sender_id       uuid not null references users (id) on delete cascade,
    body            text not null,
    created_at      timestamptz not null default now(),
    deleted_at      timestamptz
);
create index messages_conversation_created_idx on messages (conversation_id, created_at desc, id desc);

create table notifications (
    id         uuid primary key,
    user_id    uuid not null references users (id) on delete cascade,
    actor_id   uuid not null references users (id) on delete cascade,
    kind       text not null check (kind in ('like', 'reply', 'repost', 'quote', 'follow', 'mention')),
    post_id    uuid references posts (id) on delete cascade,
    created_at timestamptz not null default now(),
    read_at    timestamptz
);
create index notifications_user_created_idx on notifications (user_id, created_at desc, id desc);

create table reports (
    id          uuid primary key,
    reporter_id uuid not null references users (id) on delete cascade,
    target_type text not null check (target_type in ('post', 'user', 'message')),
    target_id   uuid not null,
    reason      text not null check (reason in ('spam', 'harassment', 'hate', 'violence', 'sexual', 'self_harm', 'impersonation', 'privacy', 'other')),
    details     text not null default '',
    status      text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
    created_at  timestamptz not null default now(),
    resolved_at timestamptz,
    resolved_by uuid references users (id) on delete set null
);
create index reports_status_created_idx on reports (status, created_at desc, id desc);
create unique index reports_one_open_per_reporter_idx on reports (reporter_id, target_type, target_id) where status = 'open';

-- Audit log of every moderator action (including viewing a reported private message).
create table moderation_actions (
    id           uuid primary key,
    moderator_id uuid not null references users (id) on delete cascade,
    report_id    uuid references reports (id) on delete set null,
    action       text not null,
    target_type  text not null,
    target_id    uuid not null,
    note         text not null default '',
    created_at   timestamptz not null default now()
);
create index moderation_actions_created_idx on moderation_actions (created_at desc, id desc);
