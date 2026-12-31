use crate::auth_ctx::VerifiedUser;
use crate::error::{AppError, AppResult};
use crate::models::{MediaDto, Page, PostDto};
use crate::queries::{emit_notification, hydrate_posts, is_blocked_either_way};
use crate::state::AppState;
use crate::storage::sanitize_image;
use crate::validation::{decode_cursor, encode_cursor, extract_hashtags, extract_mentions};
use axum::{
    Json,
    extract::{Multipart, Path, Query, State},
    http::{StatusCode, header},
    response::IntoResponse,
};
use chrono::Utc;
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
pub struct CreatePostInput {
    #[serde(default)]
    pub body: String,
    #[serde(default)]
    pub media_ids: Vec<Uuid>,
    pub reply_to_id: Option<Uuid>,
    pub quote_of_id: Option<Uuid>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LikeResponse {
    pub liked: bool,
    pub like_count: i32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RepostResponse {
    pub reposted: bool,
    pub repost_count: i32,
}

pub async fn upload_media(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    mut multipart: Multipart,
) -> AppResult<Json<MediaDto>> {
    if !state
        .rate_limiter
        .check(&format!("media:{}", me.id), 15, 0.25)
    {
        return Err(AppError::RateLimited);
    }

    let mut file_bytes: Option<Vec<u8>> = None;
    let mut alt = String::new();

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|_| AppError::Validation("Invalid multipart upload.".into()))?
    {
        match field.name() {
            Some("file") => {
                let bytes = field
                    .bytes()
                    .await
                    .map_err(|_| AppError::Validation("Failed to read uploaded file.".into()))?;
                file_bytes = Some(bytes.to_vec());
            }
            Some("alt") => {
                if let Ok(text) = field.text().await {
                    alt = text.trim().chars().take(500).collect();
                }
            }
            _ => {}
        }
    }

    let raw = file_bytes.ok_or_else(|| AppError::Validation("Missing 'file' field.".into()))?;
    let processed = sanitize_image(&raw)?;
    let key = state.storage.put_image("posts", &processed).await?;
    let id = Uuid::now_v7();

    sqlx::query(
        r#"
        insert into media (id, owner_id, storage_key, width, height, alt)
        values ($1, $2, $3, $4, $5, $6)
        "#,
    )
    .bind(id)
    .bind(me.id)
    .bind(&key)
    .bind(processed.width as i32)
    .bind(processed.height as i32)
    .bind(&alt)
    .execute(&state.db)
    .await?;

    Ok(Json(MediaDto {
        id,
        url: format!("/api/media/{key}"),
        width: processed.width as i32,
        height: processed.height as i32,
        alt,
    }))
}

pub async fn serve_media(
    State(state): State<AppState>,
    VerifiedUser(_me): VerifiedUser,
    Path(key): Path<String>,
) -> AppResult<impl IntoResponse> {
    let (bytes, content_type) = state.storage.get(&key).await?;
    Ok((
        [
            (header::CONTENT_TYPE, content_type),
            (header::CACHE_CONTROL, "private, max-age=86400"),
            (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
        ],
        bytes,
    ))
}

pub async fn create_post(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Json(input): Json<CreatePostInput>,
) -> AppResult<(StatusCode, Json<PostDto>)> {
    if !state
        .rate_limiter
        .check(&format!("post:{}", me.id), 15, 0.2)
    {
        return Err(AppError::RateLimited);
    }

    let body = input.body.trim().to_string();
    if body.chars().count() > 500 {
        return Err(AppError::Validation(
            "Post must be at most 500 characters.".into(),
        ));
    }
    if input.media_ids.len() > 4 {
        return Err(AppError::Validation("At most 4 images per post.".into()));
    }
    if body.is_empty() && input.media_ids.is_empty() && input.quote_of_id.is_none() {
        return Err(AppError::Validation("Post cannot be empty.".into()));
    }

    // Validate reply_to_id and compute root_id.
    let mut root_id: Option<Uuid> = None;
    let mut reply_author_id: Option<Uuid> = None;
    if let Some(reply_id) = input.reply_to_id {
        let row = sqlx::query(
            "select id, author_id, root_id, deleted_at, removed_at from posts where id = $1",
        )
        .bind(reply_id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound("Parent post not found.".into()))?;
        if row
            .get::<Option<chrono::DateTime<Utc>>, _>("deleted_at")
            .is_some()
            || row
                .get::<Option<chrono::DateTime<Utc>>, _>("removed_at")
                .is_some()
        {
            return Err(AppError::NotFound("Parent post is unavailable.".into()));
        }
        let author_id: Uuid = row.get("author_id");
        if is_blocked_either_way(&state.db, me.id, author_id).await? {
            return Err(AppError::Forbidden("Cannot reply to this post.".into()));
        }
        reply_author_id = Some(author_id);
        root_id = Some(row.get::<Option<Uuid>, _>("root_id").unwrap_or(reply_id));
    }

    // Validate quote_of_id.
    let mut quote_author_id: Option<Uuid> = None;
    if let Some(qid) = input.quote_of_id {
        let row =
            sqlx::query("select id, author_id, deleted_at, removed_at from posts where id = $1")
                .bind(qid)
                .fetch_optional(&state.db)
                .await?
                .ok_or_else(|| AppError::NotFound("Quoted post not found.".into()))?;
        if row
            .get::<Option<chrono::DateTime<Utc>>, _>("deleted_at")
            .is_some()
            || row
                .get::<Option<chrono::DateTime<Utc>>, _>("removed_at")
                .is_some()
        {
            return Err(AppError::NotFound("Quoted post is unavailable.".into()));
        }
        let author_id: Uuid = row.get("author_id");
        if is_blocked_either_way(&state.db, me.id, author_id).await? {
            return Err(AppError::Forbidden("Cannot quote this post.".into()));
        }
        quote_author_id = Some(author_id);
    }

    // Validate all media_ids belong to me and are unattached.
    if !input.media_ids.is_empty() {
        let count: i64 = sqlx::query_scalar(
            "select count(*) from media where id = any($1) and owner_id = $2 and post_id is null",
        )
        .bind(&input.media_ids)
        .bind(me.id)
        .fetch_one(&state.db)
        .await?;
        if count as usize != input.media_ids.len() {
            return Err(AppError::Validation(
                "One or more media items are invalid or already attached.".into(),
            ));
        }
    }

    let post_id = Uuid::now_v7();
    let now = Utc::now();

    let mut tx = state.db.begin().await?;
    sqlx::query(
        r#"
        insert into posts (id, author_id, body, reply_to_id, root_id, quote_of_id, created_at)
        values ($1, $2, $3, $4, $5, $6, $7)
        "#,
    )
    .bind(post_id)
    .bind(me.id)
    .bind(&body)
    .bind(input.reply_to_id)
    .bind(root_id)
    .bind(input.quote_of_id)
    .bind(now)
    .execute(&mut *tx)
    .await?;

    for (pos, mid) in input.media_ids.iter().enumerate() {
        sqlx::query("update media set post_id = $1, position = $2 where id = $3 and owner_id = $4")
            .bind(post_id)
            .bind(pos as i32)
            .bind(mid)
            .bind(me.id)
            .execute(&mut *tx)
            .await?;
    }

    if let Some(reply_id) = input.reply_to_id {
        sqlx::query("update posts set reply_count = reply_count + 1 where id = $1")
            .bind(reply_id)
            .execute(&mut *tx)
            .await?;
    }

    // Extract & link hashtags.
    for tag in extract_hashtags(&body) {
        let tag_id: Uuid = sqlx::query_scalar(
            r#"
            insert into hashtags (id, tag) values ($1, $2)
            on conflict (tag) do update set tag = excluded.tag
            returning id
            "#,
        )
        .bind(Uuid::now_v7())
        .bind(&tag)
        .fetch_one(&mut *tx)
        .await?;

        sqlx::query(
            "insert into post_hashtags (post_id, hashtag_id, created_at) values ($1, $2, $3) on conflict do nothing",
        )
        .bind(post_id)
        .bind(tag_id)
        .bind(now)
        .execute(&mut *tx)
        .await?;
    }

    tx.commit().await?;

    // Emit notifications (reply, quote, mentions).
    if let Some(target) = reply_author_id {
        emit_notification(&state, target, me.id, "reply", Some(post_id)).await;
    }
    if let Some(target) = quote_author_id {
        emit_notification(&state, target, me.id, "quote", Some(post_id)).await;
    }
    let mentions = extract_mentions(&body);
    if !mentions.is_empty() {
        let mentioned_ids: Vec<Uuid> = sqlx::query_scalar(
            "select id from users where lower(handle) = any($1) and status = 'active'",
        )
        .bind(&mentions)
        .fetch_all(&state.db)
        .await?;
        for uid in mentioned_ids {
            if Some(uid) != reply_author_id && Some(uid) != quote_author_id {
                emit_notification(&state, uid, me.id, "mention", Some(post_id)).await;
            }
        }
    }

    let mut map = hydrate_posts(&state.db, me.id, &[post_id], true).await?;
    let dto = map
        .remove(&post_id)
        .ok_or_else(|| AppError::Internal(anyhow::anyhow!("created post missing")))?;

    Ok((StatusCode::CREATED, Json(dto)))
}

pub async fn get_post(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<PostDto>> {
    let mut map = hydrate_posts(&state.db, me.id, &[id], true).await?;
    let dto = map
        .remove(&id)
        .ok_or_else(|| AppError::NotFound("Post not found.".into()))?;
    Ok(Json(dto))
}

pub async fn get_ancestors(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<Vec<PostDto>>> {
    // Walk up reply_to_id up to 20 levels.
    let rows = sqlx::query(
        r#"
        with recursive chain as (
            select id, reply_to_id, 0 as depth from posts where id = $1
            union all
            select p.id, p.reply_to_id, c.depth + 1
            from posts p
            join chain c on p.id = c.reply_to_id
            where c.depth < 20
        )
        select id from chain where depth > 0 order by depth desc
        "#,
    )
    .bind(id)
    .fetch_all(&state.db)
    .await?;

    let ids: Vec<Uuid> = rows.into_iter().map(|r| r.get("id")).collect();
    let mut map = hydrate_posts(&state.db, me.id, &ids, true).await?;
    let out = ids.into_iter().filter_map(|pid| map.remove(&pid)).collect();
    Ok(Json(out))
}

pub async fn get_replies(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(id): Path<Uuid>,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<PostDto>>> {
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select p.id, p.created_at
        from posts p
        join users u on u.id = p.author_id
        where p.reply_to_id = $1
          and p.deleted_at is null and p.removed_at is null
          and u.status = 'active'
          and not exists(select 1 from blocks b where (b.blocker_id = $2 and b.blocked_id = p.author_id) or (b.blocker_id = p.author_id and b.blocked_id = $2))
          and not exists(select 1 from mutes m where m.muter_id = $2 and m.muted_id = p.author_id)
          and ($3::timestamptz is null or (p.created_at, p.id) > ($3, $4))
        order by p.created_at asc, p.id asc
        limit $5
        "#,
    )
    .bind(id)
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

    let ids: Vec<Uuid> = rows.iter().map(|r| r.get("id")).collect();
    let mut map = hydrate_posts(&state.db, me.id, &ids, true).await?;
    let items = ids.into_iter().filter_map(|pid| map.remove(&pid)).collect();
    Ok(Json(Page { items, next_cursor }))
}

pub async fn delete_post(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(id): Path<Uuid>,
) -> AppResult<StatusCode> {
    let row = sqlx::query(
        "select author_id, reply_to_id, repost_of_id, deleted_at from posts where id = $1",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("Post not found.".into()))?;

    let author_id: Uuid = row.get("author_id");
    if author_id != me.id {
        return Err(AppError::Forbidden(
            "You can only delete your own posts.".into(),
        ));
    }
    if row
        .get::<Option<chrono::DateTime<Utc>>, _>("deleted_at")
        .is_some()
    {
        return Ok(StatusCode::NO_CONTENT);
    }

    let mut tx = state.db.begin().await?;
    sqlx::query("update posts set deleted_at = now() where id = $1")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    if let Some(reply_to) = row.get::<Option<Uuid>, _>("reply_to_id") {
        sqlx::query("update posts set reply_count = greatest(reply_count - 1, 0) where id = $1")
            .bind(reply_to)
            .execute(&mut *tx)
            .await?;
    }
    if let Some(repost_of) = row.get::<Option<Uuid>, _>("repost_of_id") {
        sqlx::query("update posts set repost_count = greatest(repost_count - 1, 0) where id = $1")
            .bind(repost_of)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn like_post(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<LikeResponse>> {
    let row = sqlx::query("select author_id, deleted_at, removed_at from posts where id = $1")
        .bind(id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound("Post not found.".into()))?;
    if row
        .get::<Option<chrono::DateTime<Utc>>, _>("deleted_at")
        .is_some()
        || row
            .get::<Option<chrono::DateTime<Utc>>, _>("removed_at")
            .is_some()
    {
        return Err(AppError::NotFound("Post not found.".into()));
    }
    let author_id: Uuid = row.get("author_id");
    if is_blocked_either_way(&state.db, me.id, author_id).await? {
        return Err(AppError::Forbidden("Cannot like this post.".into()));
    }

    let mut tx = state.db.begin().await?;
    let res =
        sqlx::query("insert into likes (user_id, post_id) values ($1, $2) on conflict do nothing")
            .bind(me.id)
            .bind(id)
            .execute(&mut *tx)
            .await?;

    let like_count: i32 = if res.rows_affected() > 0 {
        sqlx::query_scalar(
            "update posts set like_count = like_count + 1 where id = $1 returning like_count",
        )
        .bind(id)
        .fetch_one(&mut *tx)
        .await?
    } else {
        sqlx::query_scalar("select like_count from posts where id = $1")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?
    };
    tx.commit().await?;

    if res.rows_affected() > 0 {
        emit_notification(&state, author_id, me.id, "like", Some(id)).await;
    }

    Ok(Json(LikeResponse {
        liked: true,
        like_count,
    }))
}

pub async fn unlike_post(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<LikeResponse>> {
    let mut tx = state.db.begin().await?;
    let res = sqlx::query("delete from likes where user_id = $1 and post_id = $2")
        .bind(me.id)
        .bind(id)
        .execute(&mut *tx)
        .await?;

    let like_count: i32 = if res.rows_affected() > 0 {
        sqlx::query_scalar(
            "update posts set like_count = greatest(like_count - 1, 0) where id = $1 returning like_count",
        )
        .bind(id)
        .fetch_one(&mut *tx)
        .await?
    } else {
        sqlx::query_scalar("select like_count from posts where id = $1")
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?
            .unwrap_or(0)
    };
    tx.commit().await?;

    Ok(Json(LikeResponse {
        liked: false,
        like_count,
    }))
}

pub async fn repost_post(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<RepostResponse>> {
    let row = sqlx::query(
        "select author_id, repost_of_id, deleted_at, removed_at from posts where id = $1",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("Post not found.".into()))?;
    if row
        .get::<Option<chrono::DateTime<Utc>>, _>("deleted_at")
        .is_some()
        || row
            .get::<Option<chrono::DateTime<Utc>>, _>("removed_at")
            .is_some()
    {
        return Err(AppError::NotFound("Post not found.".into()));
    }
    if row.get::<Option<Uuid>, _>("repost_of_id").is_some() {
        return Err(AppError::Validation("Cannot repost a repost.".into()));
    }
    let author_id: Uuid = row.get("author_id");
    if is_blocked_either_way(&state.db, me.id, author_id).await? {
        return Err(AppError::Forbidden("Cannot repost this post.".into()));
    }

    let mut tx = state.db.begin().await?;
    let existing: Option<Uuid> = sqlx::query_scalar(
        "select id from posts where author_id = $1 and repost_of_id = $2 and deleted_at is null",
    )
    .bind(me.id)
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?;

    let mut created = false;
    let repost_count: i32 = if existing.is_none() {
        sqlx::query(
            "insert into posts (id, author_id, body, repost_of_id) values ($1, $2, '', $3)",
        )
        .bind(Uuid::now_v7())
        .bind(me.id)
        .bind(id)
        .execute(&mut *tx)
        .await?;
        created = true;
        sqlx::query_scalar(
            "update posts set repost_count = repost_count + 1 where id = $1 returning repost_count",
        )
        .bind(id)
        .fetch_one(&mut *tx)
        .await?
    } else {
        sqlx::query_scalar("select repost_count from posts where id = $1")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?
    };
    tx.commit().await?;

    if created {
        emit_notification(&state, author_id, me.id, "repost", Some(id)).await;
    }

    Ok(Json(RepostResponse {
        reposted: true,
        repost_count,
    }))
}

pub async fn unrepost_post(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(id): Path<Uuid>,
) -> AppResult<Json<RepostResponse>> {
    let mut tx = state.db.begin().await?;
    let res = sqlx::query(
        "update posts set deleted_at = now() where author_id = $1 and repost_of_id = $2 and deleted_at is null",
    )
    .bind(me.id)
    .bind(id)
    .execute(&mut *tx)
    .await?;

    let repost_count: i32 = if res.rows_affected() > 0 {
        sqlx::query_scalar(
            "update posts set repost_count = greatest(repost_count - 1, 0) where id = $1 returning repost_count",
        )
        .bind(id)
        .fetch_one(&mut *tx)
        .await?
    } else {
        sqlx::query_scalar("select repost_count from posts where id = $1")
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?
            .unwrap_or(0)
    };
    tx.commit().await?;

    Ok(Json(RepostResponse {
        reposted: false,
        repost_count,
    }))
}
