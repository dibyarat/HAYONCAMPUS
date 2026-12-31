use dashmap::DashMap;
use std::time::{Duration, Instant};

#[derive(Clone)]
struct Bucket {
    tokens: f64,
    last: Instant,
}

#[derive(Default)]
pub struct RateLimiter {
    buckets: DashMap<String, Bucket>,
}

impl RateLimiter {
    pub fn new() -> Self {
        Self::default()
    }

    /// Returns true if allowed, false if rate-limited.
    pub fn check(&self, key: &str, max_burst: u32, refill_per_sec: f64) -> bool {
        let now = Instant::now();
        let mut entry = self.buckets.entry(key.to_string()).or_insert(Bucket {
            tokens: max_burst as f64,
            last: now,
        });
        let elapsed = now.duration_since(entry.last).as_secs_f64();
        entry.last = now;
        entry.tokens = (entry.tokens + elapsed * refill_per_sec).min(max_burst as f64);
        if entry.tokens >= 1.0 {
            entry.tokens -= 1.0;
            true
        } else {
            false
        }
    }

    pub fn prune_older_than(&self, max_age: Duration) {
        let now = Instant::now();
        self.buckets
            .retain(|_, b| now.duration_since(b.last) < max_age);
    }
}
