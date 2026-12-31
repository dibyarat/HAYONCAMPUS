use anyhow::{Context, Result, bail};
use base64::Engine;
use std::collections::HashSet;
use std::net::SocketAddr;
use std::path::PathBuf;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SheerIdMode {
    Mock,
    SheerId,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum MailMode {
    Console,
    Resend,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StorageMode {
    Local,
    S3,
}

#[derive(Debug, Clone)]
pub struct Config {
    pub app_env: String,
    pub bind_addr: SocketAddr,
    pub database_url: String,
    pub public_web_url: String,
    pub allowed_origins: Vec<String>,
    pub cookie_secure: bool,
    pub cookie_domain: Option<String>,
    pub trust_proxy: bool,

    pub data_encryption_key: [u8; 32],
    pub blind_index_key: [u8; 32],

    pub admin_emails: HashSet<String>,

    pub sheerid_mode: SheerIdMode,
    pub sheerid_program_id: Option<String>,
    pub sheerid_access_token: Option<String>,
    pub sheerid_api_base: String,
    pub student_verification_ttl_days: i64,

    pub mail_mode: MailMode,
    pub resend_api_key: Option<String>,
    pub mail_from: String,

    pub storage_mode: StorageMode,
    pub storage_local_dir: PathBuf,
    pub s3_bucket: Option<String>,
    pub s3_region: String,
    pub s3_endpoint: Option<String>,
    pub s3_access_key_id: Option<String>,
    pub s3_secret_access_key: Option<String>,
}

impl Config {
    pub fn from_env() -> Result<Self> {
        let app_env = env_or("APP_ENV", "development");
        let bind_addr: SocketAddr = match env_opt("BIND_ADDR") {
            Some(v) => v.parse().context("invalid BIND_ADDR")?,
            None => match env_opt("PORT") {
                Some(p) => format!("0.0.0.0:{p}").parse().context("invalid PORT")?,
                None => "127.0.0.1:8080".parse().unwrap(),
            },
        };
        let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is required")?;
        let public_web_url = env_or("PUBLIC_WEB_URL", "http://localhost:5173")
            .trim_end_matches('/')
            .to_string();
        let allowed_origins: Vec<String> = env_or("ALLOWED_ORIGINS", &public_web_url)
            .split(',')
            .map(|s| s.trim().trim_end_matches('/').to_string())
            .filter(|s| !s.is_empty())
            .collect();
        let cookie_secure = env_bool("COOKIE_SECURE", app_env == "production");
        let cookie_domain = env_opt("COOKIE_DOMAIN");
        let trust_proxy = env_bool("TRUST_PROXY", false);

        let data_encryption_key = decode_key_32("DATA_ENCRYPTION_KEY")?;
        let blind_index_key = decode_key_32("BLIND_INDEX_KEY")?;

        let admin_emails = env_or("ADMIN_EMAILS", "")
            .split(',')
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty())
            .collect();

        let sheerid_mode = match env_or("SHEERID_MODE", "mock").to_ascii_lowercase().as_str() {
            "mock" => SheerIdMode::Mock,
            "sheerid" => SheerIdMode::SheerId,
            other => bail!("unsupported SHEERID_MODE: {other}"),
        };
        let sheerid_program_id = env_opt("SHEERID_PROGRAM_ID");
        let sheerid_access_token = env_opt("SHEERID_ACCESS_TOKEN");
        let sheerid_api_base = env_or("SHEERID_API_BASE", "https://services.sheerid.com")
            .trim_end_matches('/')
            .to_string();
        let student_verification_ttl_days: i64 = env_or("STUDENT_VERIFICATION_TTL_DAYS", "365")
            .parse()
            .context("invalid STUDENT_VERIFICATION_TTL_DAYS")?;

        let mail_mode = match env_or("MAIL_MODE", "console").to_ascii_lowercase().as_str() {
            "console" => MailMode::Console,
            "resend" => MailMode::Resend,
            other => bail!("unsupported MAIL_MODE: {other}"),
        };
        let resend_api_key = env_opt("RESEND_API_KEY");
        let mail_from = env_or("MAIL_FROM", "HayonCampus <no-reply@hayoncampus.in>");

        let storage_mode = match env_or("STORAGE_MODE", "local")
            .to_ascii_lowercase()
            .as_str()
        {
            "local" => StorageMode::Local,
            "s3" => StorageMode::S3,
            other => bail!("unsupported STORAGE_MODE: {other}"),
        };
        let storage_local_dir = PathBuf::from(env_or("STORAGE_LOCAL_DIR", "./data/media"));
        let s3_bucket = env_opt("S3_BUCKET");
        let s3_region = env_or("S3_REGION", "auto");
        let s3_endpoint = env_opt("S3_ENDPOINT");
        let s3_access_key_id = env_opt("S3_ACCESS_KEY_ID");
        let s3_secret_access_key = env_opt("S3_SECRET_ACCESS_KEY");

        Ok(Self {
            app_env,
            bind_addr,
            database_url,
            public_web_url,
            allowed_origins,
            cookie_secure,
            cookie_domain,
            trust_proxy,
            data_encryption_key,
            blind_index_key,
            admin_emails,
            sheerid_mode,
            sheerid_program_id,
            sheerid_access_token,
            sheerid_api_base,
            student_verification_ttl_days,
            mail_mode,
            resend_api_key,
            mail_from,
            storage_mode,
            storage_local_dir,
            s3_bucket,
            s3_region,
            s3_endpoint,
            s3_access_key_id,
            s3_secret_access_key,
        })
    }
}

fn env_or(key: &str, default: &str) -> String {
    std::env::var(key)
        .ok()
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| default.to_string())
}

fn env_opt(key: &str) -> Option<String> {
    std::env::var(key)
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}

fn env_bool(key: &str, default: bool) -> bool {
    match std::env::var(key) {
        Ok(v) => matches!(v.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes"),
        Err(_) => default,
    }
}

fn decode_key_32(var: &str) -> Result<[u8; 32]> {
    let raw = std::env::var(var).with_context(|| format!("{var} is required"))?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(raw.trim())
        .with_context(|| format!("{var} must be valid base64"))?;
    let arr: [u8; 32] = bytes
        .try_into()
        .map_err(|_| anyhow::anyhow!("{var} must decode to exactly 32 bytes"))?;
    Ok(arr)
}
