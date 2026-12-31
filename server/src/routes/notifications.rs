use crate::auth_ctx::VerifiedUser;
use crate::error::AppResult;
use crate::models::{NotificationDto, Page, UserSummary, media_url};
use crate::queries::hydrate_posts;
use crate::state::AppState;
use crate::validation::{decode_cursor, encode_cursor};
use axum::{
    Json,
    extract::{Query, State},
    http::StatusCode,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use uuid::Uuid;

const PAGE_SIZE: i64 = 25;

#[derive(Deserialize)]
pub struct CursorQuery {
    pub cursor: Option<String>,
}

#[derive(Serialize)]
pub struct UnreadCount {
    pub count: i64,
}

pub async fn list_notifications(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<NotificationDto>>> {
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select
            n.id, n.kind, n.post_id, n.created_at, n.read_at,
            u.id as actor_id, u.handle as actor_handle, u.display_name as actor_display_name,
            u.avatar_key as actor_avatar_key, u.role as actor_role, u.status as actor_status,
            u.student_verified_at as actor_sv_at, u.student_verification_expires_at as actor_sv_exp
        from notifications n
        join users u on u.id = n.actor_id
        where n.user_id = $1
          and not exists(select 1 from blocks b where (b.blocker_id = $1 and b.blocked_id = n.actor_id) or (b.blocker_id = n.actor_id and b.blocked_id = $1))
          and not exists(select 1 from mutes m where m.muter_id = $1 and m.muted_id = n.actor_id)
          and ($2::timestamptz is null or (n.created_at, n.id) < ($2, $3))
        order by n.created_at desc, n.id desc
        limit $4
        "#,
    )
    .bind(me.id)
    .bind(cursor.map(|c| c.0))
    .bind(cursor.map(|c| c.1))
    .bind(PAGE_SIZE + 1)
    .fetch_all(&state.db)
    .await?;

    let has_more = rows.len() > PAGE_SIZE as usize;
    if has_more {
        rows.truncate(PAGE_SIZE as usize);
    }
    let next_cursor = if has_more {
        rows.last()
            .map(|r| encode_cursor(r.get("created_at"), r.get("id")))
    } else {
        None
    };

    let post_ids: Vec<Uuid> = rows
        .iter()
        .filter_map(|r| r.get::<Option<Uuid>, _>("post_id"))
        .collect();
    let posts = hydrate_posts(&state.db, me.id, &post_ids, false).await?;

    let items = rows
        .into_iter()
        .map(|r| {
            let role: String = r.get("actor_role");
            let sv_at: Option<DateTime<Utc>> = r.get("actor_sv_at");
            let sv_exp: Option<DateTime<Utc>> = r.get("actor_sv_exp");
            let verified = role == "moderator"
                || role == "admin"
                || sv_at.is_some() && sv_exp.is_none_or(|e| e > Utc::now());
            let actor = UserSummary {
                id: r.get("actor_id"),
                handle: r.get("actor_handle"),
                display_name: r.get("actor_display_name"),
                avatar_url: media_url(r.get("actor_avatar_key")),
                verified,
            };
            let post = r
                .get::<Option<Uuid>, _>("post_id")
                .and_then(|pid| posts.get(&pid).cloned());
            NotificationDto {
                id: r.get("id"),
                kind: r.get("kind"),
                actor,
                post,
                created_at: r.get("created_at"),
                read: r.get::<Option<DateTime<Utc>>, _>("read_at").is_some(),
            }
        })
        .collect();

    Ok(Json(Page { items, next_cursor }))
}

pub async fn unread_count(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
) -> AppResult<Json<UnreadCount>> {
    let count: i64 = sqlx::query_scalar(
        "select count(*) from notifications where user_id = $1 and read_at is null",
    )
    .bind(me.id)
    .fetch_one(&state.db)
    .await?;
    Ok(Json(UnreadCount { count }))
}

pub async fn read_all(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
) -> AppResult<StatusCode> {
    sqlx::query("update notifications set read_at = now() where user_id = $1 and read_at is null")
        .bind(me.id)
        .execute(&state.db)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
