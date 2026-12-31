use axum::{
    body::Body,
    http::{Method, Request, StatusCode, header},
};
use hayoncampus_server::{
    build_router,
    config::{Config, MailMode, SheerIdMode, StorageMode},
    crypto::Crypto,
    mailer::Mailer,
    rate_limit::RateLimiter,
    realtime::RealtimeHub,
    sheerid::SheerIdClient,
    state::AppState,
    storage::Storage,
};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use sqlx::postgres::PgPoolOptions;
use std::collections::HashSet;
use std::sync::Arc;
use tower::ServiceExt;

async fn setup_app() -> Option<(axum::Router, sqlx::PgPool)> {
    let db_url = std::env::var("TEST_DATABASE_URL")
        .or_else(|_| std::env::var("DATABASE_URL"))
        .ok()?;
    let db = PgPoolOptions::new()
        .max_connections(5)
        .connect(&db_url)
        .await
        .ok()?;
    sqlx::migrate!("./migrations").run(&db).await.unwrap();

    // Clean tables for deterministic test run.
    sqlx::query(
        "truncate users, sessions, email_codes, student_verifications, follows, blocks, mutes, posts, media, likes, hashtags, post_hashtags, conversations, conversation_members, messages, notifications, reports, moderation_actions cascade",
    )
    .execute(&db)
    .await
    .unwrap();

    let tmp_dir = std::env::temp_dir().join(format!("hc-test-media-{}", uuid::Uuid::new_v4()));
    let mut admin_emails = HashSet::new();
    admin_emails.insert("mod@hayoncampus.in".to_string());

    let cfg = Arc::new(Config {
        app_env: "test".into(),
        bind_addr: "127.0.0.1:0".parse().unwrap(),
        database_url: db_url,
        public_web_url: "http://localhost:5173".into(),
        allowed_origins: vec!["http://localhost:5173".into()],
        cookie_secure: false,
        cookie_domain: None,
        trust_proxy: false,
        data_encryption_key: [11u8; 32],
        blind_index_key: [22u8; 32],
        admin_emails,
        sheerid_mode: SheerIdMode::Mock,
        sheerid_program_id: None,
        sheerid_access_token: None,
        sheerid_api_base: "https://services.sheerid.com".into(),
        student_verification_ttl_days: 365,
        mail_mode: MailMode::Console,
        resend_api_key: None,
        mail_from: "test@hayoncampus.in".into(),
        storage_mode: StorageMode::Local,
        storage_local_dir: tmp_dir,
        s3_bucket: None,
        s3_region: "auto".into(),
        s3_endpoint: None,
        s3_access_key_id: None,
        s3_secret_access_key: None,
    });

    let state = AppState {
        db: db.clone(),
        crypto: Crypto::new(cfg.data_encryption_key, cfg.blind_index_key),
        storage: Storage::from_config(&cfg).unwrap(),
        mailer: Mailer::from_config(&cfg),
        sheerid: SheerIdClient::from_config(&cfg),
        realtime: Arc::new(RealtimeHub::new()),
        rate_limiter: Arc::new(RateLimiter::new()),
        config: cfg,
    };

    Some((build_router(state), db))
}

async fn send_json(
    app: &axum::Router,
    method: Method,
    uri: &str,
    cookie: Option<&str>,
    body: Option<Value>,
) -> (StatusCode, Option<String>, Value) {
    let mut builder = Request::builder().method(method).uri(uri);
    if let Some(c) = cookie {
        builder = builder.header(header::COOKIE, c);
    }
    let req = if let Some(b) = body {
        builder
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(b.to_string()))
            .unwrap()
    } else {
        builder.body(Body::empty()).unwrap()
    };

    let resp = app.clone().oneshot(req).await.unwrap();
    let status = resp.status();
    let set_cookie = resp
        .headers()
        .get(header::SET_COOKIE)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.split(';').next().unwrap_or("").to_string());
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    let json_val: Value = if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes).unwrap_or(Value::Null)
    };
    (status, set_cookie, json_val)
}

async fn signup_and_verify_student(
    app: &axum::Router,
    db: &sqlx::PgPool,
    email: &str,
    handle: &str,
    display_name: &str,
) -> (String, String) {
    let (status, cookie, me) = send_json(
        app,
        Method::POST,
        "/api/auth/signup",
        None,
        Some(json!({
            "email": email,
            "password": "super-secret-password",
            "handle": handle,
            "displayName": display_name,
            "ageConfirmed": true,
            "acceptTerms": true
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "signup failed: {me}");
    let cookie = cookie.expect("session cookie");
    let user_id = me["id"].as_str().unwrap().to_string();

    // Mark email verified directly (code was logged to console)
    sqlx::query("update users set email_verified_at = now() where id = $1::uuid")
        .bind(&user_id)
        .execute(db)
        .await
        .unwrap();

    // If regular user, complete mock SheerID flow
    if me["role"].as_str() == Some("user") {
        // Must be gated before student verification
        let (st, _, err) = send_json(app, Method::GET, "/api/feed/home", Some(&cookie), None).await;
        assert_eq!(st, StatusCode::FORBIDDEN);
        assert_eq!(err["error"]["code"], "student_unverified");

        let (st, _, start) = send_json(
            app,
            Method::POST,
            "/api/verification/start",
            Some(&cookie),
            None,
        )
        .await;
        assert_eq!(st, StatusCode::OK);
        let redirect = start["redirectUrl"].as_str().unwrap();
        let tracking_id = redirect.split("trackingId=").nth(1).unwrap();

        let (st, _, done) = send_json(
            app,
            Method::POST,
            "/api/verification/mock/complete",
            Some(&cookie),
            Some(json!({ "trackingId": tracking_id, "outcome": "success" })),
        )
        .await;
        assert_eq!(st, StatusCode::OK);
        assert_eq!(done["status"], "success");
    }

    (cookie, user_id)
}

#[tokio::test]
async fn end_to_end_privacy_social_dm_and_moderation_flow() {
    let Some((app, db)) = setup_app().await else {
        eprintln!("Skipping DB integration test: DATABASE_URL / TEST_DATABASE_URL not set");
        return;
    };

    // 1. Two verified students + one moderator
    let (alice_cookie, _alice_id) =
        signup_and_verify_student(&app, &db, "alice@mit.edu", "alice_dev", "Alice").await;
    let (bob_cookie, bob_id) =
        signup_and_verify_student(&app, &db, "bob@iitb.ac.in", "bob_cs", "Bob").await;
    let (mod_cookie, _mod_id) =
        signup_and_verify_student(&app, &db, "mod@hayoncampus.in", "campus_mod", "Mod").await;

    // 2. Privacy: Public profile must NEVER expose email or college
    let (st, _, pub_bob) = send_json(
        &app,
        Method::GET,
        "/api/users/bob_cs",
        Some(&alice_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert!(pub_bob.get("email").is_none());
    assert!(pub_bob.get("college").is_none());
    assert_eq!(pub_bob["verified"], true);

    // 3. Follow, post with hashtag + mention, like, reply, trending, search
    let (st, _, _) = send_json(
        &app,
        Method::POST,
        "/api/users/bob_cs/follow",
        Some(&alice_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);

    let (st, _, post) = send_json(
        &app,
        Method::POST,
        "/api/posts",
        Some(&bob_cookie),
        Some(json!({ "body": "Hello @alice_dev! Loving #RustLang on campus." })),
    )
    .await;
    assert_eq!(st, StatusCode::CREATED);
    let post_id = post["id"].as_str().unwrap();

    // Trending should include rustlang
    let (st, _, trend) = send_json(
        &app,
        Method::GET,
        "/api/trending",
        Some(&alice_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(trend[0]["tag"], "rustlang");

    // Home feed for Alice includes Bob's post
    let (st, _, feed) = send_json(
        &app,
        Method::GET,
        "/api/feed/home",
        Some(&alice_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(feed["items"].as_array().unwrap().len(), 1);

    // 4. DMs: Alice messages Bob, moderator CANNOT read without report
    let (st, _, conv) = send_json(
        &app,
        Method::POST,
        "/api/conversations",
        Some(&alice_cookie),
        Some(json!({ "handle": "bob_cs" })),
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    let conv_id = conv["id"].as_str().unwrap();

    let (st, _, msg) = send_json(
        &app,
        Method::POST,
        &format!("/api/conversations/{conv_id}/messages"),
        Some(&alice_cookie),
        Some(json!({ "body": "Hey Bob, secret study notes!" })),
    )
    .await;
    assert_eq!(st, StatusCode::CREATED);
    let msg_id = msg["id"].as_str().unwrap();

    // Mod cannot directly list messages in Alice/Bob conversation
    let (st, _, _) = send_json(
        &app,
        Method::GET,
        &format!("/api/conversations/{conv_id}/messages"),
        Some(&mod_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::FORBIDDEN);

    // Bob reports the message -> mod views report detail -> access is audit-logged!
    let (st, _, _) = send_json(
        &app,
        Method::POST,
        "/api/reports",
        Some(&bob_cookie),
        Some(json!({
            "targetType": "message",
            "targetId": msg_id,
            "reason": "spam",
            "details": "testing report"
        })),
    )
    .await;
    assert_eq!(st, StatusCode::CREATED);

    let (st, _, reports) = send_json(
        &app,
        Method::GET,
        "/api/mod/reports?status=open",
        Some(&mod_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    let report_id = reports["items"][0]["id"].as_str().unwrap();
    // List endpoint MUST NOT include message body
    assert!(reports["items"][0]["target"].get("message").is_none());

    let (st, _, report_detail) = send_json(
        &app,
        Method::GET,
        &format!("/api/mod/reports/{report_id}"),
        Some(&mod_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(
        report_detail["target"]["message"]["body"],
        "Hey Bob, secret study notes!"
    );

    // Audit log recorded view_reported_message
    let (st, _, actions) = send_json(
        &app,
        Method::GET,
        "/api/mod/actions",
        Some(&mod_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(actions["items"][0]["action"], "view_reported_message");

    // 5. Mutual block hides profile and post
    let (st, _, _) = send_json(
        &app,
        Method::POST,
        "/api/users/alice_dev/block",
        Some(&bob_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);

    let (st, _, _) = send_json(
        &app,
        Method::GET,
        "/api/users/bob_cs",
        Some(&alice_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::NOT_FOUND);

    let (st, _, blocked_post) = send_json(
        &app,
        Method::GET,
        &format!("/api/posts/{post_id}"),
        Some(&alice_cookie),
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(blocked_post["deleted"], true);
    assert_eq!(blocked_post["body"], "");

    // 6. Account deletion erases PII and revokes sessions
    let (st, _, _) = send_json(
        &app,
        Method::DELETE,
        "/api/auth/account",
        Some(&bob_cookie),
        Some(json!({ "password": "super-secret-password" })),
    )
    .await;
    assert_eq!(st, StatusCode::NO_CONTENT);

    let (st, _, _) = send_json(&app, Method::GET, "/api/auth/me", Some(&bob_cookie), None).await;
    assert_eq!(st, StatusCode::UNAUTHORIZED);

    let status_in_db: String = sqlx::query_scalar("select status from users where id = $1::uuid")
        .bind(&bob_id)
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(status_in_db, "deleted");
}
