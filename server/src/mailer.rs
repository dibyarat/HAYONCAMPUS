use crate::config::{Config, MailMode};
use anyhow::Result;
use serde_json::json;
use tracing::{error, info, warn};

#[derive(Clone)]
pub struct Mailer {
    mode: MailMode,
    api_key: Option<String>,
    from: String,
    http: reqwest::Client,
}

impl Mailer {
    pub fn from_config(cfg: &Config) -> Self {
        if cfg.mail_mode == MailMode::Resend {
            match &cfg.resend_api_key {
                None => warn!("MAIL_MODE=resend but RESEND_API_KEY is not set"),
                Some(k) if !k.starts_with("re_") => {
                    warn!("RESEND_API_KEY does not start with 're_' — verify your Resend API key");
                }
                Some(_) => {
                    info!(from = %cfg.mail_from, "Mailer initialized in Resend mode");
                }
            }
        } else {
            info!("Mailer initialized in console mode (codes are logged, not emailed)");
        }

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
                    error!("RESEND_API_KEY is missing while MAIL_MODE=resend");
                    anyhow::bail!("Email service is not configured (missing RESEND_API_KEY).");
                };
                let text = format!(
                    "Your HayonCampus verification code is: {code}\n\nThis code expires in 15 minutes. If you did not request it, you can ignore this email."
                );
                let html = format!(
                    "<div style=\"font-family:sans-serif;max-width:480px;margin:0 auto;\">\
                     <p style=\"font-size:15px;color:#1A1524;\">Your HayonCampus verification code is:</p>\
                     <div style=\"font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 18px;background:#F9F8FC;border:1px solid #CBC3D6;display:inline-block;\">{code}</div>\
                     <p style=\"font-size:13px;color:#554E61;margin-top:16px;\">This code expires in 15 minutes. If you did not request it, you can ignore this email.</p>\
                     </div>"
                );
                let resp = self
                    .http
                    .post("https://api.resend.com/emails")
                    .bearer_auth(key)
                    .json(&json!({
                        "from": self.from,
                        "to": [to],
                        "subject": subject,
                        "text": text,
                        "html": html,
                    }))
                    .send()
                    .await?;
                if !resp.status().is_success() {
                    let status = resp.status();
                    let body = resp.text().await.unwrap_or_default();
                    error!(
                        status = %status,
                        from = %self.from,
                        purpose = purpose,
                        body = %body,
                        "Resend API rejected email delivery"
                    );
                    anyhow::bail!("Resend API error {status}: {body}");
                }
                info!(purpose = purpose, from = %self.from, "Verification email sent via Resend");
                Ok(())
            }
        }
    }
}
