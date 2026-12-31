use crate::error::AppResult;
use crate::models::{MediaDto, NotificationDto, PostDto, UserSummary, media_url};
use crate::state::AppState;
use chrono::{DateTime, Utc};
use serde_json::json;
use sqlx::{PgPool, Row};
use std::collections::HashMap;
use uuid::Uuid;

pub async fn is_blocked_either_way(db: &PgPool, a: Uuid, b: Uuid) -> AppResult<bool> {
    if a == b {
        return Ok(false);
    }
    let exists: bool = sqlx::query_scalar(
        "select exists(select 1 from blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1))",
    )
    .bind(a)
    .bind(b)
    .fetch_one(db)
    .await?;
    Ok(exists)
}

pub async fn is_muted(db: &PgPool, muter: Uuid, target: Uuid) -> AppResult<bool> {
    if muter == target {
        return Ok(false);
    }
    let exists: bool = sqlx::query_scalar(
        "select exists(select 1 from mutes where muter_id = $1 and muted_id = $2)",
    )
    .bind(muter)
    .bind(target)
    .fetch_one(db)
    .await?;
    Ok(exists)
}

pub async fn fetch_user_summary(db: &PgPool, user_id: Uuid) -> AppResult<UserSummary> {
    let row = sqlx::query(
        r#"
        select id, handle, display_name, avatar_key, role, status,
               student_verified_at, student_verification_expires_at
        from users where id = $1
        "#,
    )
    .bind(user_id)
    .fetch_one(db)
    .await?;
    Ok(row_to_user_summary(&row))
}

pub fn row_to_user_summary(row: &sqlx::postgres::PgRow) -> UserSummary {
    let status: String = row.get("status");
    if status == "deleted" {
        return UserSummary {
            id: row.get("id"),
            handle: "deleted".to_string(),
            display_name: "Deleted user".to_string(),
            avatar_url: None,
            verified: false,
        };
    }
    let role: String = row.get("role");
    let sv_at: Option<DateTime<Utc>> = row.get("student_verified_at");
    let sv_exp: Option<DateTime<Utc>> = row.get("student_verification_expires_at");
    let verified = role == "moderator"
        || role == "admin"
        || sv_at.is_some() && sv_exp.is_none_or(|e| e > Utc::now());
    UserSummary {
        id: row.get("id"),
        handle: row.get("handle"),
        display_name: row.get("display_name"),
        avatar_url: media_url(row.get("avatar_key")),
        verified,
    }
}

/// Hydrates a batch of posts (by id) for `viewer_id`, including media, replyToHandle,
/// likedByMe, repostedByMe, and one level of quoted posts.
pub async fn hydrate_posts(
    db: &PgPool,
    viewer_id: Uuid,
    post_ids: &[Uuid],
    include_quotes: bool,
) -> AppResult<HashMap<Uuid, PostDto>> {
    if post_ids.is_empty() {
        return Ok(HashMap::new());
    }

    let rows = sqlx::query(
        r#"
        select
            p.id, p.author_id, p.body, p.created_at, p.reply_to_id, p.quote_of_id,
            p.like_count, p.reply_count, p.repost_count, p.deleted_at, p.removed_at,
            u.handle as author_handle, u.display_name as author_display_name,
            u.avatar_key as author_avatar_key, u.role as author_role, u.status as author_status,
            u.student_verified_at as author_sv_at, u.student_verification_expires_at as author_sv_exp,
            ru.handle as reply_to_handle,
            exists(select 1 from likes l where l.user_id = $2 and l.post_id = p.id) as liked_by_me,
            exists(select 1 from posts rp where rp.author_id = $2 and rp.repost_of_id = p.id and rp.deleted_at is null) as reposted_by_me,
            exists(select 1 from blocks b where (b.blocker_id = $2 and b.blocked_id = p.author_id) or (b.blocker_id = p.author_id and b.blocked_id = $2)) as blocked
        from posts p
        join users u on u.id = p.author_id
        left join posts parent on parent.id = p.reply_to_id
        left join users ru on ru.id = parent.author_id
        where p.id = any($1)
        "#,
    )
    .bind(post_ids)
    .bind(viewer_id)
    .fetch_all(db)
    .await?;

    // Media for all posts in batch.
    let media_rows = sqlx::query(
        "select id, post_id, storage_key, width, height, alt from media where post_id = any($1) order by position asc",
    )
    .bind(post_ids)
    .fetch_all(db)
    .await?;

    let mut media_map: HashMap<Uuid, Vec<MediaDto>> = HashMap::new();
    for m in media_rows {
        let pid: Uuid = m.get("post_id");
        let key: String = m.get("storage_key");
        media_map.entry(pid).or_default().push(MediaDto {
            id: m.get("id"),
            url: format!("/api/media/{key}"),
            width: m.get("width"),
            height: m.get("height"),
            alt: m.get("alt"),
        });
    }

    // Collect quote_of_ids if we should hydrate one level of quotes.
    let quote_ids: Vec<Uuid> = if include_quotes {
        rows.iter()
            .filter_map(|r| r.get::<Option<Uuid>, _>("quote_of_id"))
            .collect()
    } else {
        Vec::new()
    };

    let quote_map = if include_quotes && !quote_ids.is_empty() {
        Box::pin(hydrate_posts(db, viewer_id, &quote_ids, false)).await?
    } else {
        HashMap::new()
    };

    let mut out = HashMap::with_capacity(rows.len());
    for r in rows {
        let id: Uuid = r.get("id");
        let deleted_at: Option<DateTime<Utc>> = r.get("deleted_at");
        let removed_at: Option<DateTime<Utc>> = r.get("removed_at");
        let blocked: bool = r.get("blocked");
        let author_status: String = r.get("author_status");
        let is_unavailable =
            deleted_at.is_some() || removed_at.is_some() || blocked || author_status == "banned";

        let author = if author_status == "deleted" || is_unavailable {
            UserSummary {
                id: r.get("author_id"),
                handle: if author_status == "deleted" {
                    "deleted".into()
                } else {
                    r.get("author_handle")
                },
                display_name: if author_status == "deleted" {
                    "Deleted user".into()
                } else {
                    r.get("author_display_name")
                },
                avatar_url: if is_unavailable {
                    None
                } else {
                    media_url(r.get("author_avatar_key"))
                },
                verified: false,
            }
        } else {
            let role: String = r.get("author_role");
            let sv_at: Option<DateTime<Utc>> = r.get("author_sv_at");
            let sv_exp: Option<DateTime<Utc>> = r.get("author_sv_exp");
            let verified = role == "moderator"
                || role == "admin"
                || sv_at.is_some() && sv_exp.is_none_or(|e| e > Utc::now());
            UserSummary {
                id: r.get("author_id"),
                handle: r.get("author_handle"),
                display_name: r.get("author_display_name"),
                avatar_url: media_url(r.get("author_avatar_key")),
                verified,
            }
        };

        let quote = if is_unavailable {
            None
        } else {
            r.get::<Option<Uuid>, _>("quote_of_id")
                .and_then(|qid| quote_map.get(&qid).cloned())
                .map(Box::new)
        };

        let dto = PostDto {
            id,
            author,
            body: if is_unavailable {
                String::new()
            } else {
                r.get("body")
            },
            media: if is_unavailable {
                Vec::new()
            } else {
                media_map.remove(&id).unwrap_or_default()
            },
            created_at: r.get("created_at"),
            reply_to_id: r.get("reply_to_id"),
            reply_to_handle: r.get("reply_to_handle"),
            quote,
            like_count: r.get("like_count"),
            reply_count: r.get("reply_count"),
            repost_count: r.get("repost_count"),
            liked_by_me: if is_unavailable {
                false
            } else {
                r.get("liked_by_me")
            },
            reposted_by_me: if is_unavailable {
                false
            } else {
                r.get("reposted_by_me")
            },
            deleted: is_unavailable,
        };
        out.insert(id, dto);
    }

    Ok(out)
}

/// Inserts a notification (skipping self, blocked, or muted actors) and pushes it over WebSocket.
pub async fn emit_notification(
    state: &AppState,
    recipient_id: Uuid,
    actor_id: Uuid,
    kind: &str,
    post_id: Option<Uuid>,
) {
    if recipient_id == actor_id {
        return;
    }
    if is_blocked_either_way(&state.db, recipient_id, actor_id)
        .await
        .unwrap_or(true)
    {
        return;
    }
    if is_muted(&state.db, recipient_id, actor_id)
        .await
        .unwrap_or(false)
    {
        return;
    }

    let id = Uuid::now_v7();
    let now = Utc::now();
    let res = sqlx::query(
        "insert into notifications (id, user_id, actor_id, kind, post_id, created_at) values ($1, $2, $3, $4, $5, $6)",
    )
    .bind(id)
    .bind(recipient_id)
    .bind(actor_id)
    .bind(kind)
    .bind(post_id)
    .bind(now)
    .execute(&state.db)
    .await;

    if res.is_err() {
        return;
    }

    if let Ok(actor) = fetch_user_summary(&state.db, actor_id).await {
        let post = match post_id {
            Some(pid) => hydrate_posts(&state.db, recipient_id, &[pid], true)
                .await
                .ok()
                .and_then(|mut m| m.remove(&pid)),
            None => None,
        };
        let notif = NotificationDto {
            id,
            kind: kind.to_string(),
            actor,
            post,
            created_at: now,
            read: false,
        };
        state.realtime.send_json(
            recipient_id,
            &json!({ "type": "notification", "notification": notif }),
        );
    }
}
