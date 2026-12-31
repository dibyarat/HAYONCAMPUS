use crate::config::{Config, MailMode};
use anyhow::Result;
use serde_json::json;
use tracing::{info, warn};

#[derive(Clone)]
pub struct Mailer {
    mode: MailMode,
    api_key: Option<String>,
    from: String,
    http: reqwest::Client,
}

impl Mailer {
    pub fn from_config(cfg: &Config) -> Self {
        Self {
            mode: cfg.mail_mode.clone(),
            api_key: cfg.resend_api_key.clone(),
            from: cfg.mail_from.clone(),
            http: reqwest::Client::new(),
        }
    }

    pub async fn send_code(
        &self,
        to: &str,
        subject: &str,
        code: &str,
        purpose: &str,
    ) -> Result<()> {
        match self.mode {
            MailMode::Console => {
                info!(
                    purpose = purpose,
                    code = code,
                    "[MAIL_MODE=console] Verification code generated (not sent over network)"
                );
                Ok(())
            }
            MailMode::Resend => {
                let Some(key) = &self.api_key else {
                    warn!("RESEND_API_KEY missing; falling back to console log");
                    info!(purpose = purpose, code = code, "Verification code");
                    return Ok(());
                };
                let html = format!(
                    "<p>Your HayonCampus verification code is:</p><h2 style=\"letter-spacing:4px;\">{code}</h2><p>This code expires in 15 minutes. If you did not request it, you can ignore this email.</p>"
                );
                let resp = self
                    .http
                    .post("https://api.resend.com/emails")
                    .bearer_auth(key)
                    .json(&json!({
                        "from": self.from,
                        "to": [to],
                        "subject": subject,
                        "html": html,
                    }))
                    .send()
                    .await?;
                if !resp.status().is_success() {
                    let status = resp.status();
                    let body = resp.text().await.unwrap_or_default();
                    anyhow::bail!("Resend API error {status}: {body}");
                }
                Ok(())
            }
        }
    }
}
