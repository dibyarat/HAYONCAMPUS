use crate::auth_ctx::VerifiedUser;
use crate::error::{AppError, AppResult};
use crate::models::{FeedItem, Me, Page, PublicUser, UserListItem, UserSummary, media_url};
use crate::queries::{
    emit_notification, hydrate_posts, is_blocked_either_way, row_to_user_summary,
};
use crate::state::AppState;
use crate::storage::sanitize_image;
use crate::validation::{decode_cursor, encode_cursor, validate_bio, validate_display_name};
use axum::{
    Json,
    extract::{Multipart, Path, Query, State},
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use uuid::Uuid;

const PAGE_SIZE: i64 = 20;

#[derive(Deserialize)]
pub struct CursorQuery {
    pub cursor: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProfileInput {
    pub display_name: Option<String>,
    pub bio: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FollowResponse {
    pub is_following: bool,
    pub followers_count: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BlockResponse {
    pub is_blocked: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MuteResponse {
    pub is_muted: bool,
}

async fn resolve_user_by_handle(
    state: &AppState,
    handle: &str,
) -> AppResult<sqlx::postgres::PgRow> {
    sqlx::query(
        r#"
        select id, handle, display_name, bio, avatar_key, banner_key, role, status,
               student_verified_at, student_verification_expires_at, created_at
        from users
        where lower(handle) = lower($1) and status in ('active', 'suspended')
        "#,
    )
    .bind(handle.trim())
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("User not found.".into()))
}

pub async fn get_profile(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
) -> AppResult<Json<PublicUser>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");

    // Mutual block hides profile completely (except showing isBlocked to blocker? Contract:
    // "if either user blocks the other, neither sees the other's profile or posts").
    // Allow blocker to still view minimal stub so they can unblock from profile if desired,
    // or return 404 when blocked by the target.
    let blocked_by_target: bool = sqlx::query_scalar(
        "select exists(select 1 from blocks where blocker_id = $1 and blocked_id = $2)",
    )
    .bind(target_id)
    .bind(me.id)
    .fetch_one(&state.db)
    .await?;
    if blocked_by_target {
        return Err(AppError::NotFound("User not found.".into()));
    }

    let is_blocked: bool = sqlx::query_scalar(
        "select exists(select 1 from blocks where blocker_id = $1 and blocked_id = $2)",
    )
    .bind(me.id)
    .bind(target_id)
    .fetch_one(&state.db)
    .await?;

    let is_muted: bool = sqlx::query_scalar(
        "select exists(select 1 from mutes where muter_id = $1 and muted_id = $2)",
    )
    .bind(me.id)
    .bind(target_id)
    .fetch_one(&state.db)
    .await?;

    let is_following: bool = sqlx::query_scalar(
        "select exists(select 1 from follows where follower_id = $1 and followee_id = $2)",
    )
    .bind(me.id)
    .bind(target_id)
    .fetch_one(&state.db)
    .await?;

    let follows_you: bool = sqlx::query_scalar(
        "select exists(select 1 from follows where follower_id = $1 and followee_id = $2)",
    )
    .bind(target_id)
    .bind(me.id)
    .fetch_one(&state.db)
    .await?;

    let followers_count: i64 =
        sqlx::query_scalar("select count(*) from follows where followee_id = $1")
            .bind(target_id)
            .fetch_one(&state.db)
            .await?;
    let following_count: i64 =
        sqlx::query_scalar("select count(*) from follows where follower_id = $1")
            .bind(target_id)
            .fetch_one(&state.db)
            .await?;
    let posts_count: i64 = sqlx::query_scalar(
        "select count(*) from posts where author_id = $1 and deleted_at is null and removed_at is null and reply_to_id is null",
    )
    .bind(target_id)
    .fetch_one(&state.db)
    .await?;

    let summary = row_to_user_summary(&row);
    Ok(Json(PublicUser {
        summary,
        bio: if is_blocked {
            String::new()
        } else {
            row.get("bio")
        },
        banner_url: if is_blocked {
            None
        } else {
            media_url(row.get("banner_key"))
        },
        created_at: row.get("created_at"),
        followers_count,
        following_count,
        posts_count,
        is_self: me.id == target_id,
        is_following,
        follows_you,
        is_blocked,
        is_muted,
    }))
}

pub async fn update_profile(
    State(state): State<AppState>,
    VerifiedUser(mut me): VerifiedUser,
    Json(input): Json<UpdateProfileInput>,
) -> AppResult<Json<Me>> {
    if let Some(name) = input.display_name {
        me.display_name =
            validate_display_name(&name).map_err(|m| AppError::Validation(m.into()))?;
    }
    if let Some(bio) = input.bio {
        me.bio = validate_bio(&bio).map_err(|m| AppError::Validation(m.into()))?;
    }
    sqlx::query("update users set display_name = $1, bio = $2, updated_at = now() where id = $3")
        .bind(&me.display_name)
        .bind(&me.bio)
        .bind(me.id)
        .execute(&state.db)
        .await?;
    Ok(Json(me.to_me(&state)?))
}

async fn extract_multipart_file(mut multipart: Multipart) -> AppResult<Vec<u8>> {
    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|_| AppError::Validation("Invalid multipart upload.".into()))?
    {
        if field.name() == Some("file") {
            let bytes = field
                .bytes()
                .await
                .map_err(|_| AppError::Validation("Failed to read uploaded file.".into()))?;
            return Ok(bytes.to_vec());
        }
    }
    Err(AppError::Validation("Missing 'file' field.".into()))
}

pub async fn upload_avatar(
    State(state): State<AppState>,
    VerifiedUser(mut me): VerifiedUser,
    multipart: Multipart,
) -> AppResult<Json<Me>> {
    let raw = extract_multipart_file(multipart).await?;
    let processed = sanitize_image(&raw)?;
    let key = state.storage.put_image("avatars", &processed).await?;
    if let Some(old) = me.avatar_key.replace(key.clone()) {
        state.storage.delete(&old).await;
    }
    sqlx::query("update users set avatar_key = $1, updated_at = now() where id = $2")
        .bind(&key)
        .bind(me.id)
        .execute(&state.db)
        .await?;
    Ok(Json(me.to_me(&state)?))
}

pub async fn delete_avatar(
    State(state): State<AppState>,
    VerifiedUser(mut me): VerifiedUser,
) -> AppResult<Json<Me>> {
    if let Some(old) = me.avatar_key.take() {
        state.storage.delete(&old).await;
    }
    sqlx::query("update users set avatar_key = null, updated_at = now() where id = $1")
        .bind(me.id)
        .execute(&state.db)
        .await?;
    Ok(Json(me.to_me(&state)?))
}

pub async fn upload_banner(
    State(state): State<AppState>,
    VerifiedUser(mut me): VerifiedUser,
    multipart: Multipart,
) -> AppResult<Json<Me>> {
    let raw = extract_multipart_file(multipart).await?;
    let processed = sanitize_image(&raw)?;
    let key = state.storage.put_image("banners", &processed).await?;
    if let Some(old) = me.banner_key.replace(key.clone()) {
        state.storage.delete(&old).await;
    }
    sqlx::query("update users set banner_key = $1, updated_at = now() where id = $2")
        .bind(&key)
        .bind(me.id)
        .execute(&state.db)
        .await?;
    Ok(Json(me.to_me(&state)?))
}

pub async fn delete_banner(
    State(state): State<AppState>,
    VerifiedUser(mut me): VerifiedUser,
) -> AppResult<Json<Me>> {
    if let Some(old) = me.banner_key.take() {
        state.storage.delete(&old).await;
    }
    sqlx::query("update users set banner_key = null, updated_at = now() where id = $1")
        .bind(me.id)
        .execute(&state.db)
        .await?;
    Ok(Json(me.to_me(&state)?))
}

pub async fn follow_user(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
) -> AppResult<Json<FollowResponse>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");
    if target_id == me.id {
        return Err(AppError::Validation("You cannot follow yourself.".into()));
    }
    if is_blocked_either_way(&state.db, me.id, target_id).await? {
        return Err(AppError::Forbidden("Cannot follow this user.".into()));
    }

    let res = sqlx::query(
        "insert into follows (follower_id, followee_id) values ($1, $2) on conflict do nothing",
    )
    .bind(me.id)
    .bind(target_id)
    .execute(&state.db)
    .await?;

    if res.rows_affected() > 0 {
        emit_notification(&state, target_id, me.id, "follow", None).await;
    }

    let followers_count: i64 =
        sqlx::query_scalar("select count(*) from follows where followee_id = $1")
            .bind(target_id)
            .fetch_one(&state.db)
            .await?;

    Ok(Json(FollowResponse {
        is_following: true,
        followers_count,
    }))
}

pub async fn unfollow_user(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
) -> AppResult<Json<FollowResponse>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");

    sqlx::query("delete from follows where follower_id = $1 and followee_id = $2")
        .bind(me.id)
        .bind(target_id)
        .execute(&state.db)
        .await?;

    let followers_count: i64 =
        sqlx::query_scalar("select count(*) from follows where followee_id = $1")
            .bind(target_id)
            .fetch_one(&state.db)
            .await?;

    Ok(Json(FollowResponse {
        is_following: false,
        followers_count,
    }))
}

pub async fn block_user(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
) -> AppResult<Json<BlockResponse>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");
    if target_id == me.id {
        return Err(AppError::Validation("You cannot block yourself.".into()));
    }

    sqlx::query(
        "insert into blocks (blocker_id, blocked_id) values ($1, $2) on conflict do nothing",
    )
    .bind(me.id)
    .bind(target_id)
    .execute(&state.db)
    .await?;

    // Remove follows in both directions.
    sqlx::query(
        "delete from follows where (follower_id = $1 and followee_id = $2) or (follower_id = $2 and followee_id = $1)",
    )
    .bind(me.id)
    .bind(target_id)
    .execute(&state.db)
    .await?;

    Ok(Json(BlockResponse { is_blocked: true }))
}

pub async fn unblock_user(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
) -> AppResult<Json<BlockResponse>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");
    sqlx::query("delete from blocks where blocker_id = $1 and blocked_id = $2")
        .bind(me.id)
        .bind(target_id)
        .execute(&state.db)
        .await?;
    Ok(Json(BlockResponse { is_blocked: false }))
}

pub async fn mute_user(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
) -> AppResult<Json<MuteResponse>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");
    if target_id == me.id {
        return Err(AppError::Validation("You cannot mute yourself.".into()));
    }
    sqlx::query("insert into mutes (muter_id, muted_id) values ($1, $2) on conflict do nothing")
        .bind(me.id)
        .bind(target_id)
        .execute(&state.db)
        .await?;
    Ok(Json(MuteResponse { is_muted: true }))
}

pub async fn unmute_user(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
) -> AppResult<Json<MuteResponse>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");
    sqlx::query("delete from mutes where muter_id = $1 and muted_id = $2")
        .bind(me.id)
        .bind(target_id)
        .execute(&state.db)
        .await?;
    Ok(Json(MuteResponse { is_muted: false }))
}

pub async fn list_followers(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<UserListItem>>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");
    if is_blocked_either_way(&state.db, me.id, target_id).await? {
        return Err(AppError::NotFound("User not found.".into()));
    }
    let cursor = q.cursor.as_deref().and_then(decode_cursor);

    let rows = sqlx::query(
        r#"
        select u.id, u.handle, u.display_name, u.bio, u.avatar_key, u.role, u.status,
               u.student_verified_at, u.student_verification_expires_at,
               f.created_at as cursor_ts,
               exists(select 1 from follows mf where mf.follower_id = $2 and mf.followee_id = u.id) as is_following
        from follows f
        join users u on u.id = f.follower_id
        where f.followee_id = $1
          and u.status = 'active'
          and not exists(select 1 from blocks b where (b.blocker_id = $2 and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = $2))
          and ($3::timestamptz is null or (f.created_at, u.id) < ($3, $4))
        order by f.created_at desc, u.id desc
        limit $5
        "#,
    )
    .bind(target_id)
    .bind(me.id)
    .bind(cursor.map(|c| c.0))
    .bind(cursor.map(|c| c.1))
    .bind(PAGE_SIZE + 1)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(paginate_user_list(rows)))
}

pub async fn list_following(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<UserListItem>>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");
    if is_blocked_either_way(&state.db, me.id, target_id).await? {
        return Err(AppError::NotFound("User not found.".into()));
    }
    let cursor = q.cursor.as_deref().and_then(decode_cursor);

    let rows = sqlx::query(
        r#"
        select u.id, u.handle, u.display_name, u.bio, u.avatar_key, u.role, u.status,
               u.student_verified_at, u.student_verification_expires_at,
               f.created_at as cursor_ts,
               exists(select 1 from follows mf where mf.follower_id = $2 and mf.followee_id = u.id) as is_following
        from follows f
        join users u on u.id = f.followee_id
        where f.follower_id = $1
          and u.status = 'active'
          and not exists(select 1 from blocks b where (b.blocker_id = $2 and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = $2))
          and ($3::timestamptz is null or (f.created_at, u.id) < ($3, $4))
        order by f.created_at desc, u.id desc
        limit $5
        "#,
    )
    .bind(target_id)
    .bind(me.id)
    .bind(cursor.map(|c| c.0))
    .bind(cursor.map(|c| c.1))
    .bind(PAGE_SIZE + 1)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(paginate_user_list(rows)))
}

fn paginate_user_list(mut rows: Vec<sqlx::postgres::PgRow>) -> Page<UserListItem> {
    let has_more = rows.len() > PAGE_SIZE as usize;
    if has_more {
        rows.truncate(PAGE_SIZE as usize);
    }
    let next_cursor = if has_more {
        rows.last().map(|r| {
            encode_cursor(
                r.get::<DateTime<Utc>, _>("cursor_ts"),
                r.get::<Uuid, _>("id"),
            )
        })
    } else {
        None
    };
    let items = rows
        .into_iter()
        .map(|r| UserListItem {
            summary: row_to_user_summary(&r),
            bio: r.get("bio"),
            is_following: r.get("is_following"),
        })
        .collect();
    Page { items, next_cursor }
}

pub async fn list_user_posts(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<FeedItem>>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");
    if is_blocked_either_way(&state.db, me.id, target_id).await? {
        return Err(AppError::NotFound("User not found.".into()));
    }
    let author_summary = row_to_user_summary(&row);
    let cursor = q.cursor.as_deref().and_then(decode_cursor);

    let mut rows = sqlx::query(
        r#"
        select id, repost_of_id, created_at
        from posts
        where author_id = $1
          and deleted_at is null
          and removed_at is null
          and reply_to_id is null
          and ($2::timestamptz is null or (created_at, id) < ($2, $3))
        order by created_at desc, id desc
        limit $4
        "#,
    )
    .bind(target_id)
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

    let target_post_ids: Vec<Uuid> = rows
        .iter()
        .map(|r| {
            r.get::<Option<Uuid>, _>("repost_of_id")
                .unwrap_or_else(|| r.get("id"))
        })
        .collect();
    let hydrated = hydrate_posts(&state.db, me.id, &target_post_ids, true).await?;

    let items = rows
        .into_iter()
        .filter_map(|r| {
            let repost_of: Option<Uuid> = r.get("repost_of_id");
            let pid = repost_of.unwrap_or_else(|| r.get("id"));
            let post = hydrated.get(&pid)?.clone();
            Some(FeedItem {
                post,
                reposted_by: repost_of.map(|_| author_summary.clone()),
            })
        })
        .collect();

    Ok(Json(Page { items, next_cursor }))
}

pub async fn list_user_replies(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(handle): Path<String>,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<FeedItem>>> {
    let row = resolve_user_by_handle(&state, &handle).await?;
    let target_id: Uuid = row.get("id");
    if is_blocked_either_way(&state.db, me.id, target_id).await? {
        return Err(AppError::NotFound("User not found.".into()));
    }
    let cursor = q.cursor.as_deref().and_then(decode_cursor);

    let mut rows = sqlx::query(
        r#"
        select id, created_at
        from posts
        where author_id = $1
          and deleted_at is null
          and removed_at is null
          and reply_to_id is not null
          and ($2::timestamptz is null or (created_at, id) < ($2, $3))
        order by created_at desc, id desc
        limit $4
        "#,
    )
    .bind(target_id)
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

    let ids: Vec<Uuid> = rows.iter().map(|r| r.get("id")).collect();
    let hydrated = hydrate_posts(&state.db, me.id, &ids, true).await?;
    let items = ids
        .into_iter()
        .filter_map(|id| {
            hydrated.get(&id).cloned().map(|post| FeedItem {
                post,
                reposted_by: None,
            })
        })
        .collect();

    Ok(Json(Page { items, next_cursor }))
}

pub async fn my_likes(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<FeedItem>>> {
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select l.post_id, l.created_at
        from likes l
        join posts p on p.id = l.post_id
        where l.user_id = $1
          and p.deleted_at is null and p.removed_at is null
          and not exists(select 1 from blocks b where (b.blocker_id = $1 and b.blocked_id = p.author_id) or (b.blocker_id = p.author_id and b.blocked_id = $1))
          and ($2::timestamptz is null or (l.created_at, l.post_id) < ($2, $3))
        order by l.created_at desc, l.post_id desc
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
            .map(|r| encode_cursor(r.get("created_at"), r.get("post_id")))
    } else {
        None
    };

    let ids: Vec<Uuid> = rows.iter().map(|r| r.get("post_id")).collect();
    let hydrated = hydrate_posts(&state.db, me.id, &ids, true).await?;
    let items = ids
        .into_iter()
        .filter_map(|id| {
            hydrated.get(&id).cloned().map(|post| FeedItem {
                post,
                reposted_by: None,
            })
        })
        .collect();
    Ok(Json(Page { items, next_cursor }))
}

pub async fn my_blocks(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<UserSummary>>> {
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select u.id, u.handle, u.display_name, u.avatar_key, u.role, u.status,
               u.student_verified_at, u.student_verification_expires_at,
               b.created_at as cursor_ts
        from blocks b
        join users u on u.id = b.blocked_id
        where b.blocker_id = $1
          and ($2::timestamptz is null or (b.created_at, u.id) < ($2, $3))
        order by b.created_at desc, u.id desc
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
            .map(|r| encode_cursor(r.get("cursor_ts"), r.get("id")))
    } else {
        None
    };
    let items = rows.iter().map(row_to_user_summary).collect();
    Ok(Json(Page { items, next_cursor }))
}

pub async fn my_mutes(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<UserSummary>>> {
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select u.id, u.handle, u.display_name, u.avatar_key, u.role, u.status,
               u.student_verified_at, u.student_verification_expires_at,
               m.created_at as cursor_ts
        from mutes m
        join users u on u.id = m.muted_id
        where m.muter_id = $1
          and ($2::timestamptz is null or (m.created_at, u.id) < ($2, $3))
        order by m.created_at desc, u.id desc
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
            .map(|r| encode_cursor(r.get("cursor_ts"), r.get("id")))
    } else {
        None
    };
    let items = rows.iter().map(row_to_user_summary).collect();
    Ok(Json(Page { items, next_cursor }))
}

pub async fn suggestions(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
) -> AppResult<Json<Vec<UserListItem>>> {
    let rows = sqlx::query(
        r#"
        select u.id, u.handle, u.display_name, u.bio, u.avatar_key, u.role, u.status,
               u.student_verified_at, u.student_verification_expires_at,
               (select count(*) from follows f where f.followee_id = u.id) as fc
        from users u
        where u.id <> $1
          and u.status = 'active'
          and (u.student_verified_at is not null or u.role in ('moderator', 'admin'))
          and not exists(select 1 from follows f where f.follower_id = $1 and f.followee_id = u.id)
          and not exists(select 1 from blocks b where (b.blocker_id = $1 and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = $1))
          and not exists(select 1 from mutes m where m.muter_id = $1 and m.muted_id = u.id)
        order by fc desc, u.created_at desc
        limit 5
        "#,
    )
    .bind(me.id)
    .fetch_all(&state.db)
    .await?;

    let items = rows
        .into_iter()
        .map(|r| UserListItem {
            summary: row_to_user_summary(&r),
            bio: r.get("bio"),
            is_following: false,
        })
        .collect();
    Ok(Json(items))
}
