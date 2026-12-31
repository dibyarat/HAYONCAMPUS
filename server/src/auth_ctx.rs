use crate::error::AppError;
use crate::models::{Me, media_url};
use crate::state::AppState;
use axum::{
    extract::{FromRequestParts, Request, State},
    http::{Method, header, request::Parts},
    middleware::Next,
    response::Response,
};
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use chrono::{DateTime, Duration, Utc};
use sqlx::Row;
use uuid::Uuid;

pub const SESSION_COOKIE_NAME: &str = "hc_session";
pub const SESSION_TTL_DAYS: i64 = 30;

#[derive(Debug, Clone)]
pub struct AuthUser {
    pub id: Uuid,
    pub handle: String,
    pub display_name: String,
    pub bio: String,
    pub avatar_key: Option<String>,
    pub banner_key: Option<String>,
    pub email_enc: Vec<u8>,
    pub role: String,
    pub status: String,
    pub suspended_until: Option<DateTime<Utc>>,
    pub email_verified_at: Option<DateTime<Utc>>,
    pub student_verified_at: Option<DateTime<Utc>>,
    pub student_verification_expires_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub session_id: Uuid,
}

impl AuthUser {
    pub fn is_student_verified(&self) -> bool {
        if self.role == "moderator" || self.role == "admin" {
            return true;
        }
        match self.student_verified_at {
            Some(_) => match self.student_verification_expires_at {
                Some(exp) => exp > Utc::now(),
                None => true,
            },
            None => false,
        }
    }

    pub fn is_moderator(&self) -> bool {
        self.role == "moderator" || self.role == "admin"
    }

    pub fn to_me(&self, state: &AppState) -> Result<Me, AppError> {
        let email = state
            .crypto
            .decrypt_string(&self.email_enc)
            .map_err(AppError::Internal)?;
        Ok(Me {
            id: self.id,
            handle: self.handle.clone(),
            display_name: self.display_name.clone(),
            bio: self.bio.clone(),
            avatar_url: media_url(self.avatar_key.clone()),
            banner_url: media_url(self.banner_key.clone()),
            email,
            email_verified: self.email_verified_at.is_some(),
            student_verified: self.is_student_verified(),
            role: self.role.clone(),
            created_at: self.created_at,
        })
    }
}

/// Any authenticated (non-banned/suspended/deleted) user, even if email/student unverified.
pub struct SessionUser(pub AuthUser);

/// Authenticated user whose email AND student status are verified (mods/admins exempt from SheerID).
pub struct VerifiedUser(pub AuthUser);

/// Authenticated moderator or admin.
pub struct ModeratorUser(pub AuthUser);

async fn load_session_user(parts: &mut Parts, state: &AppState) -> Result<AuthUser, AppError> {
    let jar = CookieJar::from_headers(&parts.headers);
    let raw_token = jar
        .get(SESSION_COOKIE_NAME)
        .map(|c| c.value().to_string())
        .ok_or(AppError::Unauthorized)?;
    let token_hash = crate::crypto::Crypto::sha256(raw_token.as_bytes());

    let row = sqlx::query(
        r#"
        select
            u.id, u.handle, u.display_name, u.bio, u.avatar_key, u.banner_key,
            u.email_enc, u.role, u.status, u.suspended_until,
            u.email_verified_at, u.student_verified_at, u.student_verification_expires_at,
            u.created_at,
            s.id as session_id, s.expires_at
        from sessions s
        join users u on u.id = s.user_id
        where s.token_hash = $1
        "#,
    )
    .bind(&token_hash)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::Unauthorized)?;

    let expires_at: DateTime<Utc> = row.get("expires_at");
    let session_id: Uuid = row.get("session_id");
    if expires_at <= Utc::now() {
        let _ = sqlx::query("delete from sessions where id = $1")
            .bind(session_id)
            .execute(&state.db)
            .await;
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
                    // Suspension expired — auto-reactivate.
                    let _ = sqlx::query(
                        "update users set status = 'active', suspended_until = null where id = $1",
                    )
                    .bind(user_id)
                    .execute(&state.db)
                    .await;
                }
            } else {
                return Err(AppError::Suspended("This account is suspended.".into()));
            }
        }
        _ => {}
    }

    // Touch last_seen_at asynchronously (best-effort).
    let db = state.db.clone();
    tokio::spawn(async move {
        let _ = sqlx::query("update sessions set last_seen_at = now() where id = $1")
            .bind(session_id)
            .execute(&db)
            .await;
    });

    Ok(AuthUser {
        id: user_id,
        handle: row.get("handle"),
        display_name: row.get("display_name"),
        bio: row.get("bio"),
        avatar_key: row.get("avatar_key"),
        banner_key: row.get("banner_key"),
        email_enc: row.get("email_enc"),
        role: row.get("role"),
        status,
        suspended_until,
        email_verified_at: row.get("email_verified_at"),
        student_verified_at: row.get("student_verified_at"),
        student_verification_expires_at: row.get("student_verification_expires_at"),
        created_at: row.get("created_at"),
        session_id,
    })
}

impl FromRequestParts<AppState> for SessionUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let user = load_session_user(parts, state).await?;
        Ok(SessionUser(user))
    }
}

impl FromRequestParts<AppState> for VerifiedUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let user = load_session_user(parts, state).await?;
        if user.email_verified_at.is_none() && !user.is_moderator() {
            return Err(AppError::EmailUnverified);
        }
        if !user.is_student_verified() {
            return Err(AppError::StudentUnverified);
        }
        Ok(VerifiedUser(user))
    }
}

impl FromRequestParts<AppState> for ModeratorUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let user = load_session_user(parts, state).await?;
        if !user.is_moderator() {
            return Err(AppError::Forbidden("Moderator privileges required.".into()));
        }
        Ok(ModeratorUser(user))
    }
}

pub fn build_session_cookie(state: &AppState, raw_token: String) -> Cookie<'static> {
    let mut c = Cookie::build((SESSION_COOKIE_NAME, raw_token))
        .path("/")
        .http_only(true)
        .same_site(SameSite::Lax)
        .secure(state.config.cookie_secure)
        .max_age(time::Duration::days(SESSION_TTL_DAYS));
    if let Some(domain) = &state.config.cookie_domain {
        c = c.domain(domain.clone());
    }
    c.build()
}

pub fn build_clear_cookie(state: &AppState) -> Cookie<'static> {
    let mut c = Cookie::build((SESSION_COOKIE_NAME, ""))
        .path("/")
        .http_only(true)
        .same_site(SameSite::Lax)
        .secure(state.config.cookie_secure)
        .max_age(time::Duration::seconds(0));
    if let Some(domain) = &state.config.cookie_domain {
        c = c.domain(domain.clone());
    }
    c.build()
}

pub async fn create_session(state: &AppState, user_id: Uuid) -> Result<Cookie<'static>, AppError> {
    let raw = crate::crypto::Crypto::random_token_hex(32);
    let token_hash = crate::crypto::Crypto::sha256(raw.as_bytes());
    let expires_at = Utc::now() + Duration::days(SESSION_TTL_DAYS);
    sqlx::query(
        "insert into sessions (id, user_id, token_hash, expires_at) values ($1, $2, $3, $4)",
    )
    .bind(Uuid::now_v7())
    .bind(user_id)
    .bind(&token_hash)
    .bind(expires_at)
    .execute(&state.db)
    .await?;
    Ok(build_session_cookie(state, raw))
}

/// CSRF protection: on state-changing requests (non-GET/HEAD/OPTIONS), if an `Origin` header is
/// present, verify it is in `ALLOWED_ORIGINS`. Webhooks are exempt.
pub async fn csrf_origin_check(
    State(state): State<AppState>,
    req: Request,
    next: Next,
) -> Result<Response, AppError> {
    let method = req.method().clone();
    let path = req.uri().path().to_string();
    if !matches!(method, Method::GET | Method::HEAD | Method::OPTIONS)
        && !path.starts_with("/api/webhooks/")
        && let Some(origin) = req
            .headers()
            .get(header::ORIGIN)
            .and_then(|v| v.to_str().ok())
    {
        let normalized = origin.trim_end_matches('/');
        if !state
            .config
            .allowed_origins
            .iter()
            .any(|o| o.eq_ignore_ascii_case(normalized))
        {
            return Err(AppError::Forbidden("Origin not allowed.".into()));
        }
    }
    Ok(next.run(req).await)
}
