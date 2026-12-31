use crate::{
    config::Config, crypto::Crypto, mailer::Mailer, rate_limit::RateLimiter, realtime::RealtimeHub,
    sheerid::SheerIdClient, storage::Storage,
};
use sqlx::PgPool;
use std::sync::Arc;

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub config: Arc<Config>,
    pub crypto: Crypto,
    pub storage: Storage,
    pub mailer: Mailer,
    pub sheerid: SheerIdClient,
    pub realtime: Arc<RealtimeHub>,
    pub rate_limiter: Arc<RateLimiter>,
}
