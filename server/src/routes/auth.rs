use crate::auth_ctx::{SessionUser, build_clear_cookie, create_session};
use crate::crypto::Crypto;
use crate::error::{AppError, AppResult};
use crate::models::{Me, media_url};
use crate::state::AppState;
use crate::validation::{
    validate_display_name, validate_email, validate_handle, validate_password,
};
use axum::{
    Json,
    extract::{Query, State},
    http::StatusCode,
};
use axum_extra::extract::cookie::CookieJar;
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use uuid::Uuid;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SignupInput {
    pub email: String,
    pub password: String,
    pub handle: String,
    pub display_name: String,
    pub age_confirmed: bool,
    pub accept_terms: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoginInput {
    pub email: String,
    pub password: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VerifyEmailInput {
    pub code: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForgotPasswordInput {
    pub email: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResetPasswordInput {
    pub email: String,
    pub code: String,
    pub new_password: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangePasswordInput {
    pub current_password: String,
    pub new_password: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeleteAccountInput {
    pub password: String,
}

#[derive(Deserialize)]
pub struct HandleQuery {
    pub handle: String,
}

#[derive(Serialize)]
pub struct HandleAvailability {
    pub available: bool,
    pub reason: Option<String>,
}

async fn issue_email_code(
    state: &AppState,
    user_id: Uuid,
    email: &str,
    purpose: &str,
) -> AppResult<()> {
    let code = Crypto::random_otp_6();
    let code_hash = Crypto::sha256(code.as_bytes());
    let expires_at = Utc::now() + Duration::minutes(15);

    sqlx::query(
        "insert into email_codes (id, user_id, purpose, code_hash, expires_at) values ($1, $2, $3, $4, $5)",
    )
    .bind(Uuid::now_v7())
    .bind(user_id)
    .bind(purpose)
    .bind(&code_hash)
    .bind(expires_at)
    .execute(&state.db)
    .await?;

    let subject = match purpose {
        "verify_email" => "Verify your HayonCampus email",
        _ => "Reset your HayonCampus password",
    };
    state
        .mailer
        .send_code(email, subject, &code, purpose)
        .await
        .map_err(AppError::Internal)?;
    Ok(())
}

pub async fn handle_available(
    State(state): State<AppState>,
    Query(q): Query<HandleQuery>,
) -> AppResult<Json<HandleAvailability>> {
    let handle = q.handle.trim();
    if let Err(reason) = validate_handle(handle) {
        return Ok(Json(HandleAvailability {
            available: false,
            reason: Some(reason.to_string()),
        }));
    }
    let taken: bool =
        sqlx::query_scalar("select exists(select 1 from users where lower(handle) = lower($1))")
            .bind(handle)
            .fetch_one(&state.db)
            .await?;
    Ok(Json(HandleAvailability {
        available: !taken,
        reason: if taken {
            Some("This handle is already taken.".into())
        } else {
            None
        },
    }))
}

pub async fn signup(
    State(state): State<AppState>,
    jar: CookieJar,
    Json(input): Json<SignupInput>,
) -> AppResult<(StatusCode, CookieJar, Json<Me>)> {
    if !state.rate_limiter.check("signup:global", 30, 0.5) {
        return Err(AppError::RateLimited);
    }
    if !input.age_confirmed {
        return Err(AppError::Validation(
            "You must confirm you are at least 16 years old.".into(),
        ));
    }
    if !input.accept_terms {
        return Err(AppError::Validation(
            "You must accept the Terms of Service and Community Guidelines.".into(),
        ));
    }
    validate_email(&input.email).map_err(|m| AppError::Validation(m.into()))?;
    validate_password(&input.password).map_err(|m| AppError::Validation(m.into()))?;
    let handle = input.handle.trim();
    validate_handle(handle).map_err(|m| AppError::Validation(m.into()))?;
    let display_name =
        validate_display_name(&input.display_name).map_err(|m| AppError::Validation(m.into()))?;

    let norm_email = Crypto::normalize_email(&input.email);
    let email_hash = state.crypto.email_blind_index(&norm_email);
    let email_enc = state
        .crypto
        .encrypt_string(&norm_email)
        .map_err(AppError::Internal)?;
    let password_hash = Crypto::hash_password(&input.password).map_err(AppError::Internal)?;

    let email_taken: bool =
        sqlx::query_scalar("select exists(select 1 from users where email_hash = $1)")
            .bind(&email_hash)
            .fetch_one(&state.db)
            .await?;
    if email_taken {
        return Err(AppError::Conflict(
            "An account with this email already exists.".into(),
        ));
    }

    let handle_taken: bool =
        sqlx::query_scalar("select exists(select 1 from users where lower(handle) = lower($1))")
            .bind(handle)
            .fetch_one(&state.db)
            .await?;
    if handle_taken {
        return Err(AppError::Conflict("This handle is already taken.".into()));
    }

    let role = if state.config.admin_emails.contains(&norm_email) {
        "admin"
    } else {
        "user"
    };
    let user_id = Uuid::now_v7();
    let now = Utc::now();

    sqlx::query(
        r#"
        insert into users (
            id, email_enc, email_hash, password_hash, handle, display_name,
            role, age_confirmed_at, terms_accepted_at, created_at, updated_at
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $8, $8, $8)
        "#,
    )
    .bind(user_id)
    .bind(&email_enc)
    .bind(&email_hash)
    .bind(&password_hash)
    .bind(handle)
    .bind(&display_name)
    .bind(role)
    .bind(now)
    .execute(&state.db)
    .await?;

    if let Err(err) = issue_email_code(&state, user_id, &norm_email, "verify_email").await {
        tracing::error!(error = ?err, user_id = %user_id, "failed to send signup verification email");
    }
    let cookie = create_session(&state, user_id).await?;

    let me = Me {
        id: user_id,
        handle: handle.to_string(),
        display_name,
        bio: String::new(),
        avatar_url: None,
        banner_url: None,
        email: norm_email,
        email_verified: false,
        student_verified: role == "admin",
        role: role.to_string(),
        created_at: now,
    };

    Ok((StatusCode::CREATED, jar.add(cookie), Json(me)))
}

pub async fn login(
    State(state): State<AppState>,
    jar: CookieJar,
    Json(input): Json<LoginInput>,
) -> AppResult<(CookieJar, Json<Me>)> {
    let norm_email = Crypto::normalize_email(&input.email);
    if !state
        .rate_limiter
        .check(&format!("login:{norm_email}"), 10, 0.2)
    {
        return Err(AppError::RateLimited);
    }
    let email_hash = state.crypto.email_blind_index(&norm_email);

    let row = sqlx::query(
        r#"
        select id, email_enc, password_hash, handle, display_name, bio,
               avatar_key, banner_key, role, status, suspended_until,
               email_verified_at, student_verified_at, student_verification_expires_at, created_at
        from users where email_hash = $1
        "#,
    )
    .bind(&email_hash)
    .fetch_optional(&state.db)
    .await?;

    let Some(row) = row else {
        return Err(AppError::Unauthorized);
    };

    let pw_hash: String = row.get("password_hash");
    if !Crypto::verify_password(&input.password, &pw_hash) {
        return Err(AppError::Unauthorized);
    }

    let status: String = row.get("status");
    let suspended_until: Option<DateTime<Utc>> = row.get("suspended_until");
    let user_id: Uuid = row.get("id");
    match status.as_str() {
        "deleted" => return Err(AppError::Unauthorized),
        "banned" => {
            return Err(AppError::Suspended(
                "This account has been permanently banned.".into(),
            ));
        }
        "suspended" => {
            if let Some(until) = suspended_until {
                if until > Utc::now() {
                    return Err(AppError::Suspended(format!(
                        "This account is suspended until {}.",
                        until.format("%Y-%m-%d %H:%M UTC")
                    )));
                } else {
                    sqlx::query(
                        "update users set status = 'active', suspended_until = null where id = $1",
                    )
                    .bind(user_id)
                    .execute(&state.db)
                    .await?;
                }
            } else {
                return Err(AppError::Suspended("This account is suspended.".into()));
            }
        }
        _ => {}
    }

    let cookie = create_session(&state, user_id).await?;
    let role: String = row.get("role");
    let sv_at: Option<DateTime<Utc>> = row.get("student_verified_at");
    let sv_exp: Option<DateTime<Utc>> = row.get("student_verification_expires_at");
    let student_verified = role == "moderator"
        || role == "admin"
        || sv_at.is_some() && sv_exp.is_none_or(|e| e > Utc::now());

    let me = Me {
        id: user_id,
        handle: row.get("handle"),
        display_name: row.get("display_name"),
        bio: row.get("bio"),
        avatar_url: media_url(row.get("avatar_key")),
        banner_url: media_url(row.get("banner_key")),
        email: norm_email,
        email_verified: row
            .get::<Option<DateTime<Utc>>, _>("email_verified_at")
            .is_some(),
        student_verified,
        role,
        created_at: row.get("created_at"),
    };

    Ok((jar.add(cookie), Json(me)))
}

pub async fn logout(
    State(state): State<AppState>,
    jar: CookieJar,
) -> AppResult<(StatusCode, CookieJar)> {
    if let Some(cookie) = jar.get(crate::auth_ctx::SESSION_COOKIE_NAME) {
        let token_hash = Crypto::sha256(cookie.value().as_bytes());
        let _ = sqlx::query("delete from sessions where token_hash = $1")
            .bind(&token_hash)
            .execute(&state.db)
            .await;
    }
    Ok((StatusCode::NO_CONTENT, jar.add(build_clear_cookie(&state))))
}

pub async fn me(State(state): State<AppState>, SessionUser(u): SessionUser) -> AppResult<Json<Me>> {
    Ok(Json(u.to_me(&state)?))
}

pub async fn verify_email(
    State(state): State<AppState>,
    SessionUser(mut u): SessionUser,
    Json(input): Json<VerifyEmailInput>,
) -> AppResult<Json<Me>> {
    if u.email_verified_at.is_some() {
        return Ok(Json(u.to_me(&state)?));
    }
    let code = input.code.trim();
    if code.len() != 6 || !code.chars().all(|c| c.is_ascii_digit()) {
        return Err(AppError::Validation(
            "Enter the 6-digit verification code.".into(),
        ));
    }

    let row = sqlx::query(
        r#"
        select id, code_hash, attempts, expires_at
        from email_codes
        where user_id = $1 and purpose = 'verify_email' and consumed_at is null
        order by created_at desc
        limit 1
        "#,
    )
    .bind(u.id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| {
        AppError::Validation("No active verification code. Request a new one.".into())
    })?;

    let code_id: Uuid = row.get("id");
    let attempts: i32 = row.get("attempts");
    let expires_at: DateTime<Utc> = row.get("expires_at");
    if attempts >= 5 || expires_at <= Utc::now() {
        return Err(AppError::Validation(
            "Verification code expired. Please request a new code.".into(),
        ));
    }

    let expected_hash: Vec<u8> = row.get("code_hash");
    if Crypto::sha256(code.as_bytes()) != expected_hash {
        sqlx::query("update email_codes set attempts = attempts + 1 where id = $1")
            .bind(code_id)
            .execute(&state.db)
            .await?;
        return Err(AppError::Validation("Incorrect verification code.".into()));
    }

    let now = Utc::now();
    sqlx::query("update email_codes set consumed_at = $1 where id = $2")
        .bind(now)
        .bind(code_id)
        .execute(&state.db)
        .await?;
    sqlx::query("update users set email_verified_at = $1, updated_at = $1 where id = $2")
        .bind(now)
        .bind(u.id)
        .execute(&state.db)
        .await?;

    u.email_verified_at = Some(now);
    Ok(Json(u.to_me(&state)?))
}

pub async fn resend_email_code(
    State(state): State<AppState>,
    SessionUser(u): SessionUser,
) -> AppResult<StatusCode> {
    if u.email_verified_at.is_some() {
        return Ok(StatusCode::NO_CONTENT);
    }
    if !state
        .rate_limiter
        .check(&format!("resend:{}", u.id), 3, 1.0 / 60.0)
    {
        return Err(AppError::RateLimited);
    }
    let email = state
        .crypto
        .decrypt_string(&u.email_enc)
        .map_err(AppError::Internal)?;
    issue_email_code(&state, u.id, &email, "verify_email").await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn forgot_password(
    State(state): State<AppState>,
    Json(input): Json<ForgotPasswordInput>,
) -> AppResult<StatusCode> {
    let norm_email = Crypto::normalize_email(&input.email);
    if !state
        .rate_limiter
        .check(&format!("forgot:{norm_email}"), 3, 1.0 / 60.0)
    {
        return Err(AppError::RateLimited);
    }
    let email_hash = state.crypto.email_blind_index(&norm_email);
    if let Some(user_id) = sqlx::query_scalar::<_, Uuid>(
        "select id from users where email_hash = $1 and status <> 'deleted'",
    )
    .bind(&email_hash)
    .fetch_optional(&state.db)
    .await?
    {
        if let Err(err) = issue_email_code(&state, user_id, &norm_email, "reset_password").await {
            tracing::error!(error = ?err, user_id = %user_id, "failed to send password reset email");
        }
    }
    // Always 204 to prevent account enumeration.
    Ok(StatusCode::NO_CONTENT)
}

pub async fn reset_password(
    State(state): State<AppState>,
    Json(input): Json<ResetPasswordInput>,
) -> AppResult<StatusCode> {
    validate_password(&input.new_password).map_err(|m| AppError::Validation(m.into()))?;
    let norm_email = Crypto::normalize_email(&input.email);
    let email_hash = state.crypto.email_blind_index(&norm_email);

    let user_id: Uuid =
        sqlx::query_scalar("select id from users where email_hash = $1 and status <> 'deleted'")
            .bind(&email_hash)
            .fetch_optional(&state.db)
            .await?
            .ok_or_else(|| AppError::Validation("Invalid email or reset code.".into()))?;

    let row = sqlx::query(
        r#"
        select id, code_hash, attempts, expires_at
        from email_codes
        where user_id = $1 and purpose = 'reset_password' and consumed_at is null
        order by created_at desc
        limit 1
        "#,
    )
    .bind(user_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::Validation("Invalid email or reset code.".into()))?;

    let code_id: Uuid = row.get("id");
    let attempts: i32 = row.get("attempts");
    let expires_at: DateTime<Utc> = row.get("expires_at");
    if attempts >= 5 || expires_at <= Utc::now() {
        return Err(AppError::Validation("Reset code has expired.".into()));
    }

    let expected_hash: Vec<u8> = row.get("code_hash");
    if Crypto::sha256(input.code.trim().as_bytes()) != expected_hash {
        sqlx::query("update email_codes set attempts = attempts + 1 where id = $1")
            .bind(code_id)
            .execute(&state.db)
            .await?;
        return Err(AppError::Validation("Invalid email or reset code.".into()));
    }

    let pw_hash = Crypto::hash_password(&input.new_password).map_err(AppError::Internal)?;
    let now = Utc::now();
    sqlx::query("update email_codes set consumed_at = $1 where id = $2")
        .bind(now)
        .bind(code_id)
        .execute(&state.db)
        .await?;
    sqlx::query("update users set password_hash = $1, updated_at = $2 where id = $3")
        .bind(&pw_hash)
        .bind(now)
        .bind(user_id)
        .execute(&state.db)
        .await?;
    sqlx::query("delete from sessions where user_id = $1")
        .bind(user_id)
        .execute(&state.db)
        .await?;

    Ok(StatusCode::NO_CONTENT)
}

pub async fn change_password(
    State(state): State<AppState>,
    SessionUser(u): SessionUser,
    Json(input): Json<ChangePasswordInput>,
) -> AppResult<StatusCode> {
    validate_password(&input.new_password).map_err(|m| AppError::Validation(m.into()))?;
    let current_hash: String = sqlx::query_scalar("select password_hash from users where id = $1")
        .bind(u.id)
        .fetch_one(&state.db)
        .await?;
    if !Crypto::verify_password(&input.current_password, &current_hash) {
        return Err(AppError::Validation(
            "Current password is incorrect.".into(),
        ));
    }
    let new_hash = Crypto::hash_password(&input.new_password).map_err(AppError::Internal)?;
    sqlx::query("update users set password_hash = $1, updated_at = now() where id = $2")
        .bind(&new_hash)
        .bind(u.id)
        .execute(&state.db)
        .await?;
    // Revoke other sessions, keep current.
    sqlx::query("delete from sessions where user_id = $1 and id <> $2")
        .bind(u.id)
        .bind(u.session_id)
        .execute(&state.db)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn delete_account(
    State(state): State<AppState>,
    jar: CookieJar,
    SessionUser(u): SessionUser,
    Json(input): Json<DeleteAccountInput>,
) -> AppResult<(StatusCode, CookieJar)> {
    let current_hash: String = sqlx::query_scalar("select password_hash from users where id = $1")
        .bind(u.id)
        .fetch_one(&state.db)
        .await?;
    if !Crypto::verify_password(&input.password, &current_hash) {
        return Err(AppError::Validation("Password is incorrect.".into()));
    }

    // Delete avatar/banner from storage.
    if let Some(k) = &u.avatar_key {
        state.storage.delete(k).await;
    }
    if let Some(k) = &u.banner_key {
        state.storage.delete(k).await;
    }

    // Hard-erase PII (email_enc, email_hash, password_hash, bio, handle) and mark deleted.
    let tombstone_email = format!("deleted-{}@deleted.invalid", u.id);
    let tombstone_enc = state
        .crypto
        .encrypt_string(&tombstone_email)
        .map_err(AppError::Internal)?;
    let tombstone_hash = state.crypto.email_blind_index(&tombstone_email);
    let tombstone_handle = format!("deleted_{}", &u.id.simple().to_string()[..12]);

    sqlx::query(
        r#"
        update users
        set email_enc = $1,
            email_hash = $2,
            password_hash = '!deleted',
            handle = $3,
            display_name = 'Deleted user',
            bio = '',
            avatar_key = null,
            banner_key = null,
            status = 'deleted',
            updated_at = now()
        where id = $4
        "#,
    )
    .bind(&tombstone_enc)
    .bind(&tombstone_hash)
    .bind(&tombstone_handle)
    .bind(u.id)
    .execute(&state.db)
    .await?;

    sqlx::query("delete from sessions where user_id = $1")
        .bind(u.id)
        .execute(&state.db)
        .await?;
    sqlx::query("delete from student_verifications where user_id = $1")
        .bind(u.id)
        .execute(&state.db)
        .await?;
    sqlx::query("delete from email_codes where user_id = $1")
        .bind(u.id)
        .execute(&state.db)
        .await?;

    Ok((StatusCode::NO_CONTENT, jar.add(build_clear_cookie(&state))))
}
