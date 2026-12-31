use crate::auth_ctx::VerifiedUser;
use crate::error::{AppError, AppResult};
use crate::models::{FeedItem, Page, TrendingTag, UserListItem, UserSummary};
use crate::queries::{fetch_user_summary, hydrate_posts, row_to_user_summary};
use crate::state::AppState;
use crate::validation::{decode_cursor, encode_cursor};
use axum::{
    Json,
    extract::{Path, Query, State},
    response::IntoResponse,
};
use serde::Deserialize;
use sqlx::Row;
use std::collections::HashMap;
use uuid::Uuid;

const PAGE_SIZE: i64 = 20;

#[derive(Deserialize)]
pub struct CursorQuery {
    pub cursor: Option<String>,
}

#[derive(Deserialize)]
pub struct SearchQuery {
    pub q: Option<String>,
    #[serde(rename = "type")]
    pub kind: Option<String>,
    pub cursor: Option<String>,
}

pub async fn feed_home(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<FeedItem>>> {
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select p.id, p.author_id, p.repost_of_id, p.created_at
        from posts p
        join users u on u.id = p.author_id
        where p.deleted_at is null and p.removed_at is null
          and p.reply_to_id is null
          and u.status = 'active'
          and (p.author_id = $1 or exists(select 1 from follows f where f.follower_id = $1 and f.followee_id = p.author_id))
          and not exists(select 1 from blocks b where (b.blocker_id = $1 and b.blocked_id = p.author_id) or (b.blocker_id = p.author_id and b.blocked_id = $1))
          and not exists(select 1 from mutes m where m.muter_id = $1 and m.muted_id = p.author_id)
          and ($2::timestamptz is null or (p.created_at, p.id) < ($2, $3))
        order by p.created_at desc, p.id desc
        limit $4
        "#,
    )
    .bind(me.id)
    .bind(cursor.map(|c| c.0))
    .bind(cursor.map(|c| c.1))
    .bind(PAGE_SIZE + 1)
    .fetch_all(&state.db)
    .await?;

    let page = build_feed_page(&state, me.id, &mut rows).await?;
    Ok(Json(page))
}

pub async fn feed_foryou(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<FeedItem>>> {
    // Recency + engagement score using simple offset cursor or created_at cursor.
    // To keep pagination stable and simple, rank recent posts (last 7 days weighted by engagement)
    // and fall back cleanly with created_at cursor.
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select p.id, p.author_id, p.repost_of_id, p.created_at
        from posts p
        join users u on u.id = p.author_id
        where p.deleted_at is null and p.removed_at is null
          and p.reply_to_id is null
          and p.repost_of_id is null
          and u.status = 'active'
          and not exists(select 1 from blocks b where (b.blocker_id = $1 and b.blocked_id = p.author_id) or (b.blocker_id = p.author_id and b.blocked_id = $1))
          and not exists(select 1 from mutes m where m.muter_id = $1 and m.muted_id = p.author_id)
          and ($2::timestamptz is null or (p.created_at, p.id) < ($2, $3))
        order by
          (p.like_count * 2 + p.repost_count * 3 + p.reply_count * 2 + 1)
            / power(greatest(extract(epoch from (now() - p.created_at)) / 3600.0, 0.5) + 2.0, 1.3) desc,
          p.created_at desc, p.id desc
        limit $4
        "#,
    )
    .bind(me.id)
    .bind(cursor.map(|c| c.0))
    .bind(cursor.map(|c| c.1))
    .bind(PAGE_SIZE + 1)
    .fetch_all(&state.db)
    .await?;

    let page = build_feed_page(&state, me.id, &mut rows).await?;
    Ok(Json(page))
}

async fn build_feed_page(
    state: &AppState,
    viewer_id: Uuid,
    rows: &mut Vec<sqlx::postgres::PgRow>,
) -> AppResult<Page<FeedItem>> {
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

    let target_ids: Vec<Uuid> = rows
        .iter()
        .map(|r| {
            r.get::<Option<Uuid>, _>("repost_of_id")
                .unwrap_or_else(|| r.get("id"))
        })
        .collect();
    let hydrated = hydrate_posts(&state.db, viewer_id, &target_ids, true).await?;

    // Hydrate repostedBy summaries.
    let mut reposter_cache: HashMap<Uuid, UserSummary> = HashMap::new();
    let mut items = Vec::with_capacity(rows.len());
    for r in rows.iter() {
        let repost_of: Option<Uuid> = r.get("repost_of_id");
        let pid = repost_of.unwrap_or_else(|| r.get("id"));
        let Some(post) = hydrated.get(&pid).cloned() else {
            continue;
        };
        if post.deleted {
            continue;
        }
        let reposted_by = if repost_of.is_some() {
            let author_id: Uuid = r.get("author_id");
            if let Some(u) = reposter_cache.get(&author_id) {
                Some(u.clone())
            } else if let Ok(u) = fetch_user_summary(&state.db, author_id).await {
                reposter_cache.insert(author_id, u.clone());
                Some(u)
            } else {
                None
            }
        } else {
            None
        };
        items.push(FeedItem { post, reposted_by });
    }

    Ok(Page { items, next_cursor })
}

pub async fn trending(
    State(state): State<AppState>,
    VerifiedUser(_me): VerifiedUser,
) -> AppResult<Json<Vec<TrendingTag>>> {
    let rows = sqlx::query(
        r#"
        select h.tag, count(ph.post_id) as post_count
        from post_hashtags ph
        join hashtags h on h.id = ph.hashtag_id
        join posts p on p.id = ph.post_id
        where ph.created_at >= now() - interval '24 hours'
          and p.deleted_at is null and p.removed_at is null
        group by h.tag
        order by post_count desc, h.tag asc
        limit 10
        "#,
    )
    .fetch_all(&state.db)
    .await?;

    let items = rows
        .into_iter()
        .map(|r| TrendingTag {
            tag: r.get("tag"),
            post_count: r.get("post_count"),
        })
        .collect();
    Ok(Json(items))
}

pub async fn hashtag_posts(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(tag): Path<String>,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<FeedItem>>> {
    let clean = tag.trim().trim_start_matches('#').to_ascii_lowercase();
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select p.id, p.author_id, p.repost_of_id, p.created_at
        from post_hashtags ph
        join hashtags h on h.id = ph.hashtag_id
        join posts p on p.id = ph.post_id
        join users u on u.id = p.author_id
        where h.tag = $1
          and p.deleted_at is null and p.removed_at is null
          and u.status = 'active'
          and not exists(select 1 from blocks b where (b.blocker_id = $2 and b.blocked_id = p.author_id) or (b.blocker_id = p.author_id and b.blocked_id = $2))
          and not exists(select 1 from mutes m where m.muter_id = $2 and m.muted_id = p.author_id)
          and ($3::timestamptz is null or (p.created_at, p.id) < ($3, $4))
        order by p.created_at desc, p.id desc
        limit $5
        "#,
    )
    .bind(&clean)
    .bind(me.id)
    .bind(cursor.map(|c| c.0))
    .bind(cursor.map(|c| c.1))
    .bind(PAGE_SIZE + 1)
    .fetch_all(&state.db)
    .await?;

    let page = build_feed_page(&state, me.id, &mut rows).await?;
    Ok(Json(page))
}

pub async fn search(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Query(q): Query<SearchQuery>,
) -> AppResult<axum::response::Response> {
    let query_str = q.q.unwrap_or_default().trim().to_string();
    let kind = q.kind.unwrap_or_else(|| "posts".into());

    match kind.as_str() {
        "posts" => {
            if query_str.is_empty() {
                return Ok(Json(Page::<FeedItem> {
                    items: Vec::new(),
                    next_cursor: None,
                })
                .into_response());
            }
            let cursor = q.cursor.as_deref().and_then(decode_cursor);
            let like_pat = format!("%{query_str}%");
            let mut rows = sqlx::query(
                r#"
                select p.id, p.author_id, p.repost_of_id, p.created_at
                from posts p
                join users u on u.id = p.author_id
                where p.deleted_at is null and p.removed_at is null
                  and p.repost_of_id is null
                  and u.status = 'active'
                  and (p.search @@ plainto_tsquery('simple', $1) or p.body ilike $2)
                  and not exists(select 1 from blocks b where (b.blocker_id = $3 and b.blocked_id = p.author_id) or (b.blocker_id = p.author_id and b.blocked_id = $3))
                  and not exists(select 1 from mutes m where m.muter_id = $3 and m.muted_id = p.author_id)
                  and ($4::timestamptz is null or (p.created_at, p.id) < ($4, $5))
                order by p.created_at desc, p.id desc
                limit $6
                "#,
            )
            .bind(&query_str)
            .bind(&like_pat)
            .bind(me.id)
            .bind(cursor.map(|c| c.0))
            .bind(cursor.map(|c| c.1))
            .bind(PAGE_SIZE + 1)
            .fetch_all(&state.db)
            .await?;

            let page = build_feed_page(&state, me.id, &mut rows).await?;
            Ok(Json(page).into_response())
        }
        "users" => {
            if query_str.is_empty() {
                return Ok(Json(Page::<UserListItem> {
                    items: Vec::new(),
                    next_cursor: None,
                })
                .into_response());
            }
            let clean = query_str.trim_start_matches('@');
            let pat = format!("%{clean}%");
            let rows = sqlx::query(
                r#"
                select u.id, u.handle, u.display_name, u.bio, u.avatar_key, u.role, u.status,
                       u.student_verified_at, u.student_verification_expires_at,
                       exists(select 1 from follows f where f.follower_id = $2 and f.followee_id = u.id) as is_following
                from users u
                where u.status = 'active'
                  and (u.student_verified_at is not null or u.role in ('moderator', 'admin'))
                  and (u.handle ilike $1 or u.display_name ilike $1)
                  and not exists(select 1 from blocks b where (b.blocker_id = $2 and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = $2))
                order by (lower(u.handle) = lower($3)) desc, u.created_at desc
                limit $4
                "#,
            )
            .bind(&pat)
            .bind(me.id)
            .bind(clean)
            .bind(PAGE_SIZE)
            .fetch_all(&state.db)
            .await?;

            let items = rows
                .into_iter()
                .map(|r| UserListItem {
                    summary: row_to_user_summary(&r),
                    bio: r.get("bio"),
                    is_following: r.get("is_following"),
                })
                .collect();
            Ok(Json(Page {
                items,
                next_cursor: None,
            })
            .into_response())
        }
        "tags" => {
            let clean = query_str.trim_start_matches('#').to_ascii_lowercase();
            let pat = format!("%{clean}%");
            let rows = sqlx::query(
                r#"
                select h.tag, count(ph.post_id) as post_count
                from hashtags h
                left join post_hashtags ph on ph.hashtag_id = h.id
                where h.tag ilike $1
                group by h.tag
                order by post_count desc, h.tag asc
                limit $2
                "#,
            )
            .bind(&pat)
            .bind(PAGE_SIZE)
            .fetch_all(&state.db)
            .await?;

            let items: Vec<TrendingTag> = rows
                .into_iter()
                .map(|r| TrendingTag {
                    tag: r.get("tag"),
                    post_count: r.get("post_count"),
                })
                .collect();
            Ok(Json(Page {
                items,
                next_cursor: None,
            })
            .into_response())
        }
        _ => Err(AppError::Validation(
            "type must be 'posts', 'users', or 'tags'.".into(),
        )),
    }
}
