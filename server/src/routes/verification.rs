use crate::auth_ctx::SessionUser;
use crate::config::SheerIdMode;
use crate::crypto::Crypto;
use crate::error::{AppError, AppResult};
use crate::sheerid::VerificationOutcome;
use crate::state::AppState;
use axum::{Json, extract::State, http::StatusCode};
use chrono::{Duration, Utc};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use uuid::Uuid;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VerificationStatus {
    pub status: String,
    pub mode: &'static str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StartVerificationResponse {
    pub redirect_url: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MockCompleteInput {
    pub tracking_id: String,
    pub outcome: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SheerIdWebhookPayload {
    pub verification_id: Option<String>,
    pub current_step: Option<String>,
    pub metadata: Option<serde_json::Value>,
}

async fn apply_outcome(
    state: &AppState,
    verification_row_id: Uuid,
    user_id: Uuid,
    provider_verification_id: Option<&str>,
    outcome: VerificationOutcome,
) -> AppResult<()> {
    sqlx::query(
        r#"
        update student_verifications
        set status = $1,
            provider_verification_id = coalesce($2, provider_verification_id),
            updated_at = now()
        where id = $3
        "#,
    )
    .bind(outcome.as_str())
    .bind(provider_verification_id)
    .bind(verification_row_id)
    .execute(&state.db)
    .await?;

    if outcome == VerificationOutcome::Success {
        let now = Utc::now();
        let expires = now + Duration::days(state.config.student_verification_ttl_days);
        sqlx::query(
            r#"
            update users
            set student_verified_at = $1,
                student_verification_expires_at = $2,
                updated_at = $1
            where id = $3
            "#,
        )
        .bind(now)
        .bind(expires)
        .bind(user_id)
        .execute(&state.db)
        .await?;
    }
    Ok(())
}

pub async fn get_status(
    State(state): State<AppState>,
    SessionUser(u): SessionUser,
) -> AppResult<Json<VerificationStatus>> {
    if u.is_student_verified() {
        return Ok(Json(VerificationStatus {
            status: "success".into(),
            mode: state.sheerid.mode_str(),
        }));
    }
    let latest: Option<String> = sqlx::query_scalar(
        "select status from student_verifications where user_id = $1 order by created_at desc limit 1",
    )
    .bind(u.id)
    .fetch_optional(&state.db)
    .await?;

    Ok(Json(VerificationStatus {
        status: latest.unwrap_or_else(|| "none".into()),
        mode: state.sheerid.mode_str(),
    }))
}

pub async fn start_verification(
    State(state): State<AppState>,
    SessionUser(u): SessionUser,
) -> AppResult<Json<StartVerificationResponse>> {
    if u.email_verified_at.is_none() && !u.is_moderator() {
        return Err(AppError::EmailUnverified);
    }
    let tracking_id = Crypto::random_token_hex(16);
    sqlx::query(
        r#"
        insert into student_verifications (id, user_id, provider, tracking_id, status)
        values ($1, $2, $3, $4, 'pending')
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(u.id)
    .bind(state.sheerid.mode_str())
    .bind(&tracking_id)
    .execute(&state.db)
    .await?;

    let redirect_url = state.sheerid.build_redirect_url(&tracking_id)?;
    Ok(Json(StartVerificationResponse { redirect_url }))
}

pub async fn refresh_verification(
    State(state): State<AppState>,
    SessionUser(u): SessionUser,
) -> AppResult<Json<VerificationStatus>> {
    if u.is_student_verified() {
        return Ok(Json(VerificationStatus {
            status: "success".into(),
            mode: state.sheerid.mode_str(),
        }));
    }
    let row = sqlx::query(
        r#"
        select id, status, provider_verification_id
        from student_verifications
        where user_id = $1
        order by created_at desc
        limit 1
        "#,
    )
    .bind(u.id)
    .fetch_optional(&state.db)
    .await?;

    let Some(row) = row else {
        return Ok(Json(VerificationStatus {
            status: "none".into(),
            mode: state.sheerid.mode_str(),
        }));
    };

    let row_id: Uuid = row.get("id");
    let status: String = row.get("status");
    let provider_vid: Option<String> = row.get("provider_verification_id");

    if state.sheerid.mode == SheerIdMode::SheerId
        && status == "pending"
        && let Some(vid) = provider_vid.as_deref()
    {
        let outcome = state.sheerid.fetch_status(vid).await?;
        apply_outcome(&state, row_id, u.id, Some(vid), outcome).await?;
        return Ok(Json(VerificationStatus {
            status: outcome.as_str().into(),
            mode: state.sheerid.mode_str(),
        }));
    }

    Ok(Json(VerificationStatus {
        status,
        mode: state.sheerid.mode_str(),
    }))
}

pub async fn mock_complete(
    State(state): State<AppState>,
    SessionUser(u): SessionUser,
    Json(input): Json<MockCompleteInput>,
) -> AppResult<Json<VerificationStatus>> {
    if state.sheerid.mode != SheerIdMode::Mock {
        return Err(AppError::Forbidden(
            "Mock verification is disabled in this environment.".into(),
        ));
    }
    let outcome = match input.outcome.as_str() {
        "success" => VerificationOutcome::Success,
        "rejected" => VerificationOutcome::Rejected,
        _ => {
            return Err(AppError::Validation(
                "outcome must be 'success' or 'rejected'.".into(),
            ));
        }
    };

    let row =
        sqlx::query("select id from student_verifications where tracking_id = $1 and user_id = $2")
            .bind(input.tracking_id.trim())
            .bind(u.id)
            .fetch_optional(&state.db)
            .await?
            .ok_or_else(|| AppError::NotFound("Verification session not found.".into()))?;

    let row_id: Uuid = row.get("id");
    let mock_vid = format!("mock_{}", Uuid::new_v4());
    apply_outcome(&state, row_id, u.id, Some(&mock_vid), outcome).await?;

    Ok(Json(VerificationStatus {
        status: outcome.as_str().into(),
        mode: state.sheerid.mode_str(),
    }))
}

/// Server-to-server SheerID webhook. We never persist any student PII from the webhook body —
/// we re-query SheerID's API for the verification step if configured, or read only `currentStep`.
pub async fn sheerid_webhook(
    State(state): State<AppState>,
    Json(payload): Json<SheerIdWebhookPayload>,
) -> AppResult<StatusCode> {
    let Some(vid) = payload.verification_id.as_deref() else {
        return Ok(StatusCode::NO_CONTENT);
    };
    let tracking_id = payload
        .metadata
        .as_ref()
        .and_then(|m| m.get("trackingId"))
        .and_then(|v| v.as_str());

    let row = if let Some(tid) = tracking_id {
        sqlx::query("select id, user_id from student_verifications where tracking_id = $1")
            .bind(tid)
            .fetch_optional(&state.db)
            .await?
    } else {
        sqlx::query(
            "select id, user_id from student_verifications where provider_verification_id = $1",
        )
        .bind(vid)
        .fetch_optional(&state.db)
        .await?
    };

    let Some(row) = row else {
        return Ok(StatusCode::NO_CONTENT);
    };
    let row_id: Uuid = row.get("id");
    let user_id: Uuid = row.get("user_id");

    // In live SheerID mode, verify directly against SheerID API to prevent forged webhooks.
    let outcome = if state.sheerid.mode == SheerIdMode::SheerId {
        state.sheerid.fetch_status(vid).await?
    } else {
        match payload.current_step.as_deref() {
            Some("success") => VerificationOutcome::Success,
            Some("rejected" | "fraud") => VerificationOutcome::Rejected,
            Some("error") => VerificationOutcome::Error,
            _ => VerificationOutcome::Pending,
        }
    };

    apply_outcome(&state, row_id, user_id, Some(vid), outcome).await?;
    Ok(StatusCode::NO_CONTENT)
}
