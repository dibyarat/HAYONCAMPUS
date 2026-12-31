use crate::config::{Config, SheerIdMode};
use crate::error::{AppError, AppResult};
use serde::Deserialize;

#[derive(Clone)]
pub struct SheerIdClient {
    pub mode: SheerIdMode,
    program_id: Option<String>,
    access_token: Option<String>,
    api_base: String,
    public_web_url: String,
    http: reqwest::Client,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum VerificationOutcome {
    Pending,
    Success,
    Rejected,
    Error,
}

impl VerificationOutcome {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Pending => "pending",
            Self::Success => "success",
            Self::Rejected => "rejected",
            Self::Error => "error",
        }
    }
}

impl SheerIdClient {
    pub fn from_config(cfg: &Config) -> Self {
        Self {
            mode: cfg.sheerid_mode.clone(),
            program_id: cfg.sheerid_program_id.clone(),
            access_token: cfg.sheerid_access_token.clone(),
            api_base: cfg.sheerid_api_base.clone(),
            public_web_url: cfg.public_web_url.clone(),
            http: reqwest::Client::new(),
        }
    }

    pub fn mode_str(&self) -> &'static str {
        match self.mode {
            SheerIdMode::Mock => "mock",
            SheerIdMode::SheerId => "sheerid",
        }
    }

    pub fn build_redirect_url(&self, tracking_id: &str) -> AppResult<String> {
        match self.mode {
            SheerIdMode::Mock => Ok(format!(
                "{}/verify/mock?trackingId={tracking_id}",
                self.public_web_url
            )),
            SheerIdMode::SheerId => {
                let program_id = self.program_id.as_deref().ok_or_else(|| {
                    AppError::Internal(anyhow::anyhow!("SHEERID_PROGRAM_ID is not configured"))
                })?;
                // Hosted SheerID verification page; metadata[trackingId] correlates callback/webhook
                // without storing any student PII on our side.
                Ok(format!(
                    "{}/verify/{program_id}/?metadata[trackingId]={tracking_id}",
                    self.api_base
                ))
            }
        }
    }

    /// Queries SheerID REST API v2 for the status of a verificationId.
    /// We intentionally deserialize ONLY `currentStep` and ignore any PII fields.
    pub async fn fetch_status(
        &self,
        provider_verification_id: &str,
    ) -> AppResult<VerificationOutcome> {
        if self.mode == SheerIdMode::Mock {
            return Ok(VerificationOutcome::Pending);
        }
        let token = self.access_token.as_deref().ok_or_else(|| {
            AppError::Internal(anyhow::anyhow!("SHEERID_ACCESS_TOKEN is not configured"))
        })?;

        #[derive(Deserialize)]
        #[serde(rename_all = "camelCase")]
        struct StepResp {
            current_step: String,
        }

        let url = format!(
            "{}/rest/v2/verification/{provider_verification_id}",
            self.api_base
        );
        let resp = self
            .http
            .get(&url)
            .bearer_auth(token)
            .send()
            .await
            .map_err(|e| AppError::Internal(e.into()))?;

        if !resp.status().is_success() {
            return Ok(VerificationOutcome::Error);
        }

        let data: StepResp = resp
            .json()
            .await
            .map_err(|e| AppError::Internal(e.into()))?;
        Ok(match data.current_step.as_str() {
            "success" => VerificationOutcome::Success,
            "error" => VerificationOutcome::Error,
            "rejected" | "fraud" => VerificationOutcome::Rejected,
            _ => VerificationOutcome::Pending,
        })
    }
}
