use base64::Engine;
use chrono::{DateTime, Utc};
use regex::Regex;
use std::collections::HashSet;
use std::sync::LazyLock;
use uuid::Uuid;

static HANDLE_RE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[A-Za-z0-9_]{3,20}$").unwrap());
static EMAIL_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^[^\s@]+@[^\s@]+\.[^\s@]+$").unwrap());
static HASHTAG_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)(?:^|[^A-Za-z0-9_])#([A-Za-z0-9_]{1,50})").unwrap());
static MENTION_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)(?:^|[^A-Za-z0-9_])@([A-Za-z0-9_]{3,20})").unwrap());

static RESERVED_HANDLES: LazyLock<HashSet<&'static str>> = LazyLock::new(|| {
    [
        "home",
        "explore",
        "notifications",
        "messages",
        "settings",
        "moderation",
        "mod",
        "admin",
        "login",
        "signup",
        "logout",
        "register",
        "verify",
        "verify-email",
        "verify-student",
        "forgot-password",
        "reset-password",
        "privacy",
        "terms",
        "guidelines",
        "post",
        "posts",
        "hashtag",
        "hashtags",
        "search",
        "api",
        "ws",
        "media",
        "static",
        "assets",
        "about",
        "help",
        "support",
        "hayoncampus",
        "campassist",
        "studyos",
        "official",
        "deleted",
        "system",
        "root",
        "me",
        "users",
        "trending",
    ]
    .into_iter()
    .collect()
});

pub fn validate_handle(handle: &str) -> Result<(), &'static str> {
    if !HANDLE_RE.is_match(handle) {
        return Err(
            "Handle must be 3 to 20 characters using only letters, numbers, and underscores.",
        );
    }
    let lower = handle.to_ascii_lowercase();
    if RESERVED_HANDLES.contains(lower.as_str()) {
        return Err("This handle is reserved.");
    }
    if lower.starts_with("deleted_") {
        return Err("This handle is reserved.");
    }
    Ok(())
}

pub fn validate_email(email: &str) -> Result<(), &'static str> {
    let trimmed = email.trim();
    if trimmed.len() > 254 || !EMAIL_RE.is_match(trimmed) {
        return Err("Please enter a valid email address.");
    }
    Ok(())
}

pub fn validate_password(password: &str) -> Result<(), &'static str> {
    let len = password.chars().count();
    if !(10..=128).contains(&len) {
        return Err("Password must be between 10 and 128 characters.");
    }
    Ok(())
}

pub fn validate_display_name(name: &str) -> Result<String, &'static str> {
    let trimmed = name.trim();
    let len = trimmed.chars().count();
    if !(1..=50).contains(&len) {
        return Err("Display name must be between 1 and 50 characters.");
    }
    Ok(trimmed.to_string())
}

pub fn validate_bio(bio: &str) -> Result<String, &'static str> {
    let trimmed = bio.trim();
    if trimmed.chars().count() > 160 {
        return Err("Bio must be at most 160 characters.");
    }
    Ok(trimmed.to_string())
}

pub fn extract_hashtags(body: &str) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for cap in HASHTAG_RE.captures_iter(body) {
        if let Some(m) = cap.get(1) {
            let tag = m.as_str().to_ascii_lowercase();
            if seen.insert(tag.clone()) {
                out.push(tag);
            }
        }
    }
    out
}

pub fn extract_mentions(body: &str) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for cap in MENTION_RE.captures_iter(body) {
        if let Some(m) = cap.get(1) {
            let handle = m.as_str().to_ascii_lowercase();
            if seen.insert(handle.clone()) {
                out.push(handle);
            }
        }
    }
    out
}

/// Cursor encodes (created_at_micros, uuid) as URL-safe base64.
pub fn encode_cursor(ts: DateTime<Utc>, id: Uuid) -> String {
    let raw = format!("{}:{}", ts.timestamp_micros(), id);
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(raw.as_bytes())
}

pub fn decode_cursor(cursor: &str) -> Option<(DateTime<Utc>, Uuid)> {
    let bytes = base64::engine::general_purpose::URL_SAFE_NO_PAD
        .decode(cursor)
        .ok()?;
    let s = String::from_utf8(bytes).ok()?;
    let (ts_str, id_str) = s.split_once(':')?;
    let micros: i64 = ts_str.parse().ok()?;
    let ts = DateTime::from_timestamp_micros(micros)?;
    let id = Uuid::parse_str(id_str).ok()?;
    Some((ts, id))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_hashtags_and_mentions() {
        let text = "Hello #RustLang and @Alice_1! Also #rustlang and email@example.com #CS101";
        assert_eq!(extract_hashtags(text), vec!["rustlang", "cs101"]);
        assert_eq!(extract_mentions(text), vec!["alice_1"]);
    }

    #[test]
    fn cursor_roundtrip() {
        let now = Utc::now();
        let id = Uuid::new_v4();
        let c = encode_cursor(now, id);
        let (ts2, id2) = decode_cursor(&c).unwrap();
        assert_eq!(ts2.timestamp_micros(), now.timestamp_micros());
        assert_eq!(id2, id);
    }

    #[test]
    fn reserved_handles_rejected() {
        assert!(validate_handle("home").is_err());
        assert!(validate_handle("Home").is_err());
        assert!(validate_handle("ab").is_err());
        assert!(validate_handle("good_handle_99").is_ok());
    }
}
