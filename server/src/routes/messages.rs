use crate::auth_ctx::VerifiedUser;
use crate::error::{AppError, AppResult};
use crate::models::{ConversationDto, LastMessagePreview, MessageDto, Page};
use crate::queries::{fetch_user_summary, is_blocked_either_way};
use crate::state::AppState;
use crate::validation::{decode_cursor, encode_cursor};
use axum::{
    Json,
    extract::{
        Path, Query, State,
        ws::{Message as WsMessage, WebSocket, WebSocketUpgrade},
    },
    http::StatusCode,
    response::IntoResponse,
};
use chrono::{DateTime, Utc};
use futures::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::Row;
use uuid::Uuid;

const PAGE_SIZE: i64 = 30;

#[derive(Deserialize)]
pub struct CursorQuery {
    pub cursor: Option<String>,
}

#[derive(Deserialize)]
pub struct CreateConversationInput {
    pub handle: String,
}

#[derive(Deserialize)]
pub struct SendMessageInput {
    pub body: String,
}

#[derive(Serialize)]
pub struct UnreadCount {
    pub count: i64,
}

fn canonical_pair_key(a: Uuid, b: Uuid) -> String {
    if a < b {
        format!("{a}:{b}")
    } else {
        format!("{b}:{a}")
    }
}

pub async fn list_conversations(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<ConversationDto>>> {
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select
            c.id, c.last_message_at,
            cm_self.last_read_at,
            cm_other.user_id as other_id
        from conversations c
        join conversation_members cm_self on cm_self.conversation_id = c.id and cm_self.user_id = $1
        join conversation_members cm_other on cm_other.conversation_id = c.id and cm_other.user_id <> $1
        where not exists(select 1 from blocks b where (b.blocker_id = $1 and b.blocked_id = cm_other.user_id) or (b.blocker_id = cm_other.user_id and b.blocked_id = $1))
          and ($2::timestamptz is null or (c.last_message_at, c.id) < ($2, $3))
        order by c.last_message_at desc, c.id desc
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
            .map(|r| encode_cursor(r.get("last_message_at"), r.get("id")))
    } else {
        None
    };

    let mut items = Vec::with_capacity(rows.len());
    for r in rows {
        let conv_id: Uuid = r.get("id");
        let other_id: Uuid = r.get("other_id");
        let last_read_at: DateTime<Utc> = r.get("last_read_at");
        let updated_at: DateTime<Utc> = r.get("last_message_at");
        let other = fetch_user_summary(&state.db, other_id).await?;

        let last_row = sqlx::query(
            "select body, sender_id, created_at from messages where conversation_id = $1 and deleted_at is null order by created_at desc, id desc limit 1",
        )
        .bind(conv_id)
        .fetch_optional(&state.db)
        .await?;

        let (last_message, unread) = match last_row {
            Some(lr) => {
                let sender_id: Uuid = lr.get("sender_id");
                let created_at: DateTime<Utc> = lr.get("created_at");
                let unread = sender_id != me.id && created_at > last_read_at;
                (
                    Some(LastMessagePreview {
                        body: lr.get("body"),
                        sender_id,
                        created_at,
                    }),
                    unread,
                )
            }
            None => (None, false),
        };

        items.push(ConversationDto {
            id: conv_id,
            other,
            last_message,
            unread,
            updated_at,
        });
    }

    Ok(Json(Page { items, next_cursor }))
}

pub async fn get_or_create_conversation(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Json(input): Json<CreateConversationInput>,
) -> AppResult<Json<ConversationDto>> {
    let target_id: Uuid = sqlx::query_scalar(
        "select id from users where lower(handle) = lower($1) and status = 'active'",
    )
    .bind(input.handle.trim().trim_start_matches('@'))
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("User not found.".into()))?;

    if target_id == me.id {
        return Err(AppError::Validation("You cannot message yourself.".into()));
    }
    if is_blocked_either_way(&state.db, me.id, target_id).await? {
        return Err(AppError::Forbidden("Cannot message this user.".into()));
    }

    let pair_key = canonical_pair_key(me.id, target_id);
    let existing = sqlx::query("select id, last_message_at from conversations where pair_key = $1")
        .bind(&pair_key)
        .fetch_optional(&state.db)
        .await?;

    let (conv_id, updated_at) = if let Some(row) = existing {
        (
            row.get::<Uuid, _>("id"),
            row.get::<DateTime<Utc>, _>("last_message_at"),
        )
    } else {
        let cid = Uuid::now_v7();
        let now = Utc::now();
        let mut tx = state.db.begin().await?;
        sqlx::query("insert into conversations (id, pair_key, created_at, last_message_at) values ($1, $2, $3, $3)")
            .bind(cid)
            .bind(&pair_key)
            .bind(now)
            .execute(&mut *tx)
            .await?;
        sqlx::query(
            "insert into conversation_members (conversation_id, user_id, last_read_at) values ($1, $2, $3), ($1, $4, $3)",
        )
        .bind(cid)
        .bind(me.id)
        .bind(now)
        .bind(target_id)
        .execute(&mut *tx)
        .await?;
        tx.commit().await?;
        (cid, now)
    };

    let other = fetch_user_summary(&state.db, target_id).await?;
    let last_row = sqlx::query(
        "select body, sender_id, created_at from messages where conversation_id = $1 and deleted_at is null order by created_at desc, id desc limit 1",
    )
    .bind(conv_id)
    .fetch_optional(&state.db)
    .await?;

    let last_message = last_row.map(|lr| LastMessagePreview {
        body: lr.get("body"),
        sender_id: lr.get("sender_id"),
        created_at: lr.get("created_at"),
    });

    Ok(Json(ConversationDto {
        id: conv_id,
        other,
        last_message,
        unread: false,
        updated_at,
    }))
}

async fn ensure_member_and_peer(state: &AppState, conv_id: Uuid, user_id: Uuid) -> AppResult<Uuid> {
    let is_member: bool = sqlx::query_scalar(
        "select exists(select 1 from conversation_members where conversation_id = $1 and user_id = $2)",
    )
    .bind(conv_id)
    .bind(user_id)
    .fetch_one(&state.db)
    .await?;
    if !is_member {
        return Err(AppError::Forbidden(
            "You are not a member of this conversation.".into(),
        ));
    }
    let peer_id: Uuid = sqlx::query_scalar(
        "select user_id from conversation_members where conversation_id = $1 and user_id <> $2 limit 1",
    )
    .bind(conv_id)
    .bind(user_id)
    .fetch_one(&state.db)
    .await?;
    Ok(peer_id)
}

pub async fn list_messages(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(conv_id): Path<Uuid>,
    Query(q): Query<CursorQuery>,
) -> AppResult<Json<Page<MessageDto>>> {
    let _peer = ensure_member_and_peer(&state, conv_id, me.id).await?;
    let cursor = q.cursor.as_deref().and_then(decode_cursor);
    let mut rows = sqlx::query(
        r#"
        select id, conversation_id, sender_id, body, created_at
        from messages
        where conversation_id = $1 and deleted_at is null
          and ($2::timestamptz is null or (created_at, id) < ($2, $3))
        order by created_at desc, id desc
        limit $4
        "#,
    )
    .bind(conv_id)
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

    let items = rows
        .into_iter()
        .map(|r| MessageDto {
            id: r.get("id"),
            conversation_id: r.get("conversation_id"),
            sender_id: r.get("sender_id"),
            body: r.get("body"),
            created_at: r.get("created_at"),
        })
        .collect();

    Ok(Json(Page { items, next_cursor }))
}

pub async fn send_message(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(conv_id): Path<Uuid>,
    Json(input): Json<SendMessageInput>,
) -> AppResult<(StatusCode, Json<MessageDto>)> {
    if !state.rate_limiter.check(&format!("dm:{}", me.id), 30, 0.5) {
        return Err(AppError::RateLimited);
    }
    let peer_id = ensure_member_and_peer(&state, conv_id, me.id).await?;
    if is_blocked_either_way(&state.db, me.id, peer_id).await? {
        return Err(AppError::Forbidden(
            "Cannot send messages to this user.".into(),
        ));
    }
    let body = input.body.trim().to_string();
    let len = body.chars().count();
    if !(1..=2000).contains(&len) {
        return Err(AppError::Validation(
            "Message must be between 1 and 2000 characters.".into(),
        ));
    }

    let id = Uuid::now_v7();
    let now = Utc::now();
    let mut tx = state.db.begin().await?;
    sqlx::query(
        "insert into messages (id, conversation_id, sender_id, body, created_at) values ($1, $2, $3, $4, $5)",
    )
    .bind(id)
    .bind(conv_id)
    .bind(me.id)
    .bind(&body)
    .bind(now)
    .execute(&mut *tx)
    .await?;
    sqlx::query("update conversations set last_message_at = $1 where id = $2")
        .bind(now)
        .bind(conv_id)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        "update conversation_members set last_read_at = $1 where conversation_id = $2 and user_id = $3",
    )
    .bind(now)
    .bind(conv_id)
    .bind(me.id)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;

    let msg = MessageDto {
        id,
        conversation_id: conv_id,
        sender_id: me.id,
        body,
        created_at: now,
    };

    let payload = json!({ "type": "message", "message": msg });
    state.realtime.send_json(peer_id, &payload);
    state.realtime.send_json(me.id, &payload);

    Ok((StatusCode::CREATED, Json(msg)))
}

pub async fn mark_conversation_read(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    Path(conv_id): Path<Uuid>,
) -> AppResult<StatusCode> {
    let _peer = ensure_member_and_peer(&state, conv_id, me.id).await?;
    sqlx::query(
        "update conversation_members set last_read_at = now() where conversation_id = $1 and user_id = $2",
    )
    .bind(conv_id)
    .bind(me.id)
    .execute(&state.db)
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn unread_count(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
) -> AppResult<Json<UnreadCount>> {
    let count: i64 = sqlx::query_scalar(
        r#"
        select count(distinct cm.conversation_id)
        from conversation_members cm
        join messages m on m.conversation_id = cm.conversation_id
        where cm.user_id = $1
          and m.deleted_at is null
          and m.sender_id <> $1
          and m.created_at > cm.last_read_at
        "#,
    )
    .bind(me.id)
    .fetch_one(&state.db)
    .await?;
    Ok(Json(UnreadCount { count }))
}

pub async fn ws_handler(
    State(state): State<AppState>,
    VerifiedUser(me): VerifiedUser,
    ws: WebSocketUpgrade,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_socket(socket, state, me.id))
}

async fn handle_socket(socket: WebSocket, state: AppState, user_id: Uuid) {
    let (mut sender, mut receiver) = socket.split();
    let mut rx = state.realtime.subscribe(user_id);

    let send_task = tokio::spawn(async move {
        while let Some(msg) = rx.recv().await {
            if sender.send(WsMessage::Text(msg.into())).await.is_err() {
                break;
            }
        }
    });

    // Drain client frames (pings/pongs/close).
    while let Some(Ok(frame)) = receiver.next().await {
        if matches!(frame, WsMessage::Close(_)) {
            break;
        }
    }

    send_task.abort();
}
