pub mod auth;
pub mod feeds;
pub mod messages;
pub mod moderation;
pub mod notifications;
pub mod posts;
pub mod users;
pub mod verification;

use crate::auth_ctx::csrf_origin_check;
use crate::state::AppState;
use axum::{
    Json, Router,
    extract::DefaultBodyLimit,
    http::{HeaderValue, Method, header},
    middleware,
    routing::{delete, get, patch, post},
};
use serde_json::json;
use tower_http::{cors::CorsLayer, trace::TraceLayer};

async fn healthz() -> Json<serde_json::Value> {
    Json(json!({ "status": "ok" }))
}

pub fn build_router(state: AppState) -> Router {
    let api = Router::new()
        // Auth
        .route("/auth/signup", post(auth::signup))
        .route("/auth/login", post(auth::login))
        .route("/auth/logout", post(auth::logout))
        .route("/auth/me", get(auth::me))
        .route("/auth/email/verify", post(auth::verify_email))
        .route("/auth/email/resend", post(auth::resend_email_code))
        .route("/auth/password/forgot", post(auth::forgot_password))
        .route("/auth/password/reset", post(auth::reset_password))
        .route("/auth/password/change", post(auth::change_password))
        .route("/auth/account", delete(auth::delete_account))
        .route("/handles/available", get(auth::handle_available))
        // Student verification (SheerID)
        .route("/verification", get(verification::get_status))
        .route(
            "/verification/start",
            post(verification::start_verification),
        )
        .route(
            "/verification/refresh",
            post(verification::refresh_verification),
        )
        .route(
            "/verification/mock/complete",
            post(verification::mock_complete),
        )
        .route("/webhooks/sheerid", post(verification::sheerid_webhook))
        // Users & profiles
        .route("/users/{handle}", get(users::get_profile))
        .route("/me/profile", patch(users::update_profile))
        .route(
            "/me/avatar",
            post(users::upload_avatar).delete(users::delete_avatar),
        )
        .route(
            "/me/banner",
            post(users::upload_banner).delete(users::delete_banner),
        )
        .route(
            "/users/{handle}/follow",
            post(users::follow_user).delete(users::unfollow_user),
        )
        .route(
            "/users/{handle}/block",
            post(users::block_user).delete(users::unblock_user),
        )
        .route(
            "/users/{handle}/mute",
            post(users::mute_user).delete(users::unmute_user),
        )
        .route("/users/{handle}/followers", get(users::list_followers))
        .route("/users/{handle}/following", get(users::list_following))
        .route("/users/{handle}/posts", get(users::list_user_posts))
        .route("/users/{handle}/replies", get(users::list_user_replies))
        .route("/me/likes", get(users::my_likes))
        .route("/me/blocks", get(users::my_blocks))
        .route("/me/mutes", get(users::my_mutes))
        .route("/suggestions", get(users::suggestions))
        // Media & Posts
        .route("/media", post(posts::upload_media))
        .route("/media/{*key}", get(posts::serve_media))
        .route("/posts", post(posts::create_post))
        .route(
            "/posts/{id}",
            get(posts::get_post).delete(posts::delete_post),
        )
        .route("/posts/{id}/ancestors", get(posts::get_ancestors))
        .route("/posts/{id}/replies", get(posts::get_replies))
        .route(
            "/posts/{id}/like",
            post(posts::like_post).delete(posts::unlike_post),
        )
        .route(
            "/posts/{id}/repost",
            post(posts::repost_post).delete(posts::unrepost_post),
        )
        // Feeds & Discovery
        .route("/feed/home", get(feeds::feed_home))
        .route("/feed/foryou", get(feeds::feed_foryou))
        .route("/trending", get(feeds::trending))
        .route("/hashtags/{tag}/posts", get(feeds::hashtag_posts))
        .route("/search", get(feeds::search))
        // Notifications
        .route("/notifications", get(notifications::list_notifications))
        .route(
            "/notifications/unread-count",
            get(notifications::unread_count),
        )
        .route("/notifications/read-all", post(notifications::read_all))
        // Direct messages & WebSocket
        .route(
            "/conversations",
            get(messages::list_conversations).post(messages::get_or_create_conversation),
        )
        .route(
            "/conversations/{id}/messages",
            get(messages::list_messages).post(messages::send_message),
        )
        .route(
            "/conversations/{id}/read",
            post(messages::mark_conversation_read),
        )
        .route("/messages/unread-count", get(messages::unread_count))
        .route("/ws", get(messages::ws_handler))
        // Reports & Moderation
        .route("/reports", post(moderation::create_report))
        .route("/mod/reports", get(moderation::list_reports))
        .route("/mod/reports/{id}", get(moderation::get_report))
        .route(
            "/mod/reports/{id}/resolve",
            post(moderation::resolve_report),
        )
        .route("/mod/posts/{id}/restore", post(moderation::restore_post))
        .route("/mod/users/{id}/unban", post(moderation::unban_user))
        .route("/mod/actions", get(moderation::list_actions));

    let origins: Vec<HeaderValue> = state
        .config
        .allowed_origins
        .iter()
        .filter_map(|o| HeaderValue::from_str(o).ok())
        .collect();

    let cors = CorsLayer::new()
        .allow_origin(origins)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([header::CONTENT_TYPE, header::ACCEPT])
        .allow_credentials(true);

    Router::new()
        .route("/healthz", get(healthz))
        .nest("/api", api)
        .layer(middleware::from_fn_with_state(
            state.clone(),
            csrf_origin_check,
        ))
        .layer(DefaultBodyLimit::max(10 * 1024 * 1024))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
