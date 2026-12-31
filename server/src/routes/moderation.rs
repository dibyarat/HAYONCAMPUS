use crate::auth_ctx::{ModeratorUser, VerifiedUser};
use crate::error::{AppError, AppResult};
use crate::models::{ModActionDto, Page, ReportDto, ReportTargetDto, ReportedMessageDto};
use crate::queries::{fetch_user_summary, hydrate_posts};
use crate::state::AppState;
use crate::validation::{decode_cursor, encode_cursor};
use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use chrono::{Duration, Utc};
use serde::Deserialize;
use sqlx::Row;
use uuid::Uuid;

const PAGE_SIZE: i64 = 25;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateReportInput {
    pub target_type: String,
    pub target_id: Uuid,
    pub reason: String,
    #[serde(default)]
    pub details: String,
}

#[derive(Deserialize)]
pub struct ListReportsQuery {
    pub status: Option<String>,
    pub cursor: Option<String>,
}

#[derive(Deserialize)]
pub struct CursorQuery {
    pub cursor: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolveReportInput {
    pub action: String,
    #[serde(default)]
    pub note: String,
    pub suspend_days: Option<i64>,
}

const VALID_REASONS: &[&str] = &[
    "spam",
    "harassment",
    "hate",
    "violence",
    "sexual",
    "self_harm",
    "impersonation",
    "privacy",
    "other",
];

pub async fn create_report(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Json(input): Json<CreateReportInput>,
) -> AppResult<StatusCode> {
    if !matches!(input.target_type.as_str(), "post" | "user" | "message") {
        return Err(AppError::Validation(
            "targetType must be 'post', 'user', or 'message'.".into(),
        ));
    }
    if !VALID_REASONS.contains(&input.reason.as_str()) {
        return Err(AppError::Validation("Invalid report reason.".into()));
    }
    let details: String = input.details.trim().chars().take(1000).collect();

    // Verify target exists & caller is authorized to report it.
    match input.target_type.as_str() {
        "post" => {
            let exists: bool =
                sqlx::query_scalar("select exists(select 1 from posts where id = $1)")
                    .bind(input.target_id)
                    .fetch_one(&state.db)
                    .await?;
            if !exists {
                return Err(AppError::NotFound("Post not found.".into()));
            }
        }
        "user" => {
            if input.target_id == me.id {
                return Err(AppError::Validation("You cannot report yourself.".into()));
            }
            let exists: bool =
                sqlx::query_scalar("select exists(select 1 from users where id = $1)")
                    .bind(input.target_id)
                    .fetch_one(&state.db)
                    .await?;
            if !exists {
                return Err(AppError::NotFound("User not found.".into()));
            }
        }
        "message" => {
            // Only a participant of the conversation may report a message.
            let allowed: bool = sqlx::query_scalar(
                r#"
                select exists(
                    select 1 from messages m
                    join conversation_members cm on cm.conversation_id = m.conversation_id
                    where m.id = $1 and cm.user_id = $2
                )
                "#,
            )
            .bind(input.target_id)
            .bind(me.id)
            .fetch_one(&state.db)
            .await?;
            if !allowed {
                return Err(AppError::Forbidden(
                    "You can only report messages in your own conversations.".into(),
                ));
            }
        }
        _ => unreachable!(),
    }

    sqlx::query(
        r#"
        insert into reports (id, reporter_id, target_type, target_id, reason, details)
        values ($1, $2, $3, $4, $5, $6)
        on conflict do nothing
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(me.id)
    .bind(&input.target_type)
    .bind(input.target_id)
    .bind(&input.reason)
    .bind(&details)
    .execute(&state.db)
    .await?;

    Ok(StatusCode::CREATED)
}

async fn hydrate_report(
    state: &AppState,
    mod_id: Uuid,
    row: &sqlx::postgres::PgRow,
    include_message_body: bool,
) -> AppResult<ReportDto> {
    let reporter_id: Uuid = row.get("reporter_id");
    let target_type: String = row.get("target_type");
    let target_id: Uuid = row.get("target_id");
    let reporter = fetch_user_summary(&state.db, reporter_id).await?;

    let mut target = ReportTargetDto::default();
    match target_type.as_str() {
        "post" => {
            let mut m = hydrate_posts(&state.db, mod_id, &[target_id], true).await?;
            target.post = m.remove(&target_id);
        }
        "user" => {
            if let Ok(u) = fetch_user_summary(&state.db, target_id).await {
                target.user = Some(u);
            }
        }
        "message" if include_message_body => {
            if let Some(mr) =
                sqlx::query("select id, sender_id, body, created_at from messages where id = $1")
                    .bind(target_id)
                    .fetch_optional(&state.db)
                    .await?
            {
                let sender_id: Uuid = mr.get("sender_id");
                let sender = fetch_user_summary(&state.db, sender_id).await?;
                target.message = Some(ReportedMessageDto {
                    id: mr.get("id"),
                    body: mr.get("body"),
                    created_at: mr.get("created_at"),
                    sender,
                });
            }
        }
        _ => {}
    }

    Ok(ReportDto {
        id: row.get("id"),
        target_type,
        target_id,
        reason: row.get("reason"),
        details: row.get("details"),
        status: row.get("status"),
        created_at: row.get("created_at"),
        reporter,
        target,
    })
}

pub async fn list_reports(
    State(state): State<AppState>,
    ModeratorUser(mod_user): ModeratorUser,
    Query(q): Query<ListReportsQuery>,
) -> AppResult<Json<Page<ReportDto>>> {
    let status = q.status.unwrap_or_else(|| "open".into());
    if !matches!(status.as_str(), "open" | "actioned" | "dismissed") {
        return Err(AppError::Validation(
            "status must be 'open', 'actioned', or 'dismissed'.".into(),
        ));
    }
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select id, reporter_id, target_type, target_id, reason, details, status, created_at
        from reports
        where status = $1
          and ($2::timestamptz is null or (created_at, id) < ($2, $3))
        order by created_at desc, id desc
        limit $4
        "#,
    )
    .bind(&status)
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

    let mut items = Vec::with_capacity(rows.len());
    for r in &rows {
        // Never include private DM message body in list endpoint!
        items.push(hydrate_report(&state, mod_user.id, r, false).await?);
    }

    Ok(Json(Page { items, next_cursor }))
}

pub async fn get_report(
    State(state): State<AppState>,
    ModeratorUser(mod_user): ModeratorUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<ReportDto>> {
    let row = sqlx::query(
        "select id, reporter_id, target_type, target_id, reason, details, status, created_at from reports where id = $1",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("Report not found.".into()))?;

    let target_type: String = row.get("target_type");
    let target_id: Uuid = row.get("target_id");

    // Audit-log moderator access to a reported DM message!
    if target_type == "message" {
        sqlx::query(
            r#"
            insert into moderation_actions (id, moderator_id, report_id, action, target_type, target_id, note)
            values ($1, $2, $3, 'view_reported_message', 'message', $4, 'Viewed reported DM content')
            "#,
        )
        .bind(Uuid::now_v7())
        .bind(mod_user.id)
        .bind(id)
        .bind(target_id)
        .execute(&state.db)
        .await?;
    }

    let dto = hydrate_report(&state, mod_user.id, &row, true).await?;
    Ok(Json(dto))
}

pub async fn resolve_report(
    State(state): State<AppState>,
    ModeratorUser(mod_user): ModeratorUser,
    Path(id): Path<Uuid>,
    Json(input): Json<ResolveReportInput>,
) -> AppResult<StatusCode> {
    if !matches!(
        input.action.as_str(),
        "dismiss" | "remove_content" | "suspend_user" | "ban_user"
    ) {
        return Err(AppError::Validation("Invalid moderation action.".into()));
    }
    let note: String = input.note.trim().chars().take(1000).collect();

    let row = sqlx::query("select target_type, target_id from reports where id = $1")
        .bind(id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound("Report not found.".into()))?;
    let target_type: String = row.get("target_type");
    let target_id: Uuid = row.get("target_id");

    // Determine target user id if actioning a user (or the author of a reported post/message).
    let target_user_id: Option<Uuid> = match target_type.as_str() {
        "user" => Some(target_id),
        "post" => {
            sqlx::query_scalar("select author_id from posts where id = $1")
                .bind(target_id)
                .fetch_optional(&state.db)
                .await?
        }
        "message" => {
            sqlx::query_scalar("select sender_id from messages where id = $1")
                .bind(target_id)
                .fetch_optional(&state.db)
                .await?
        }
        _ => None,
    };

    let mut tx = state.db.begin().await?;
    let new_status = if input.action == "dismiss" {
        "dismissed"
    } else {
        "actioned"
    };

    match input.action.as_str() {
        "dismiss" => {}
        "remove_content" => match target_type.as_str() {
            "post" => {
                sqlx::query("update posts set removed_at = now() where id = $1")
                    .bind(target_id)
                    .execute(&mut *tx)
                    .await?;
            }
            "message" => {
                sqlx::query("update messages set deleted_at = now() where id = $1")
                    .bind(target_id)
                    .execute(&mut *tx)
                    .await?;
            }
            _ => {
                return Err(AppError::Validation(
                    "remove_content applies only to posts or messages.".into(),
                ));
            }
        },
        "suspend_user" => {
            let uid = target_user_id
                .ok_or_else(|| AppError::NotFound("Target user not found.".into()))?;
            let days = input.suspend_days.unwrap_or(7).clamp(1, 365);
            let until = Utc::now() + Duration::days(days);
            sqlx::query(
                "update users set status = 'suspended', suspended_until = $1, updated_at = now() where id = $2 and role = 'user'",
            )
            .bind(until)
            .bind(uid)
            .execute(&mut *tx)
            .await?;
            sqlx::query("delete from sessions where user_id = $1")
                .bind(uid)
                .execute(&mut *tx)
                .await?;
        }
        "ban_user" => {
            let uid = target_user_id
                .ok_or_else(|| AppError::NotFound("Target user not found.".into()))?;
            sqlx::query(
                "update users set status = 'banned', suspended_until = null, updated_at = now() where id = $1 and role = 'user'",
            )
            .bind(uid)
            .execute(&mut *tx)
            .await?;
            sqlx::query("delete from sessions where user_id = $1")
                .bind(uid)
                .execute(&mut *tx)
                .await?;
        }
        _ => unreachable!(),
    }

    sqlx::query(
        "update reports set status = $1, resolved_at = now(), resolved_by = $2 where id = $3",
    )
    .bind(new_status)
    .bind(mod_user.id)
    .bind(id)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        insert into moderation_actions (id, moderator_id, report_id, action, target_type, target_id, note)
        values ($1, $2, $3, $4, $5, $6, $7)
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(mod_user.id)
    .bind(id)
    .bind(&input.action)
    .bind(&target_type)
    .bind(target_id)
    .bind(&note)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn restore_post(
    State(state): State<AppState>,
    ModeratorUser(mod_user): ModeratorUser,
    Path(id): Path<Uuid>,
) -> AppResult<StatusCode> {
    let mut tx = state.db.begin().await?;
    sqlx::query("update posts set removed_at = null where id = $1")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        r#"
        insert into moderation_actions (id, moderator_id, action, target_type, target_id, note)
        values ($1, $2, 'restore_post', 'post', $3, '')
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(mod_user.id)
    .bind(id)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn unban_user(
    State(state): State<AppState>,
    ModeratorUser(mod_user): ModeratorUser,
    Path(id): Path<Uuid>,
) -> AppResult<StatusCode> {
    let mut tx = state.db.begin().await?;
    sqlx::query(
        "update users set status = 'active', suspended_until = null, updated_at = now() where id = $1 and status in ('banned', 'suspended')",
    )
    .bind(id)
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        r#"
        insert into moderation_actions (id, moderator_id, action, target_type, target_id, note)
        values ($1, $2, 'unban_user', 'user', $3, '')
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(mod_user.id)
    .bind(id)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn list_actions(
    State(state): State<AppState>,
    ModeratorUser(_mod_user): ModeratorUser,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<ModActionDto>>> {
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select id, moderator_id, action, target_type, target_id, note, created_at
        from moderation_actions
        where ($1::timestamptz is null or (created_at, id) < ($1, $2))
        order by created_at desc, id desc
        limit $3
        "#,
    )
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

    let mut items = Vec::with_capacity(rows.len());
    for r in rows {
        let mod_id: Uuid = r.get("moderator_id");
        let moderator = fetch_user_summary(&state.db, mod_id).await?;
        items.push(ModActionDto {
            id: r.get("id"),
            moderator,
            action: r.get("action"),
            target_type: r.get("target_type"),
            target_id: r.get("target_id"),
            note: r.get("note"),
            created_at: r.get("created_at"),
        });
    }

    Ok(Json(Page { items, next_cursor }))
}
