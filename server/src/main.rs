use anyhow::Result;
use hayoncampus_server::{
    build_router, config::Config, crypto::Crypto, mailer::Mailer, rate_limit::RateLimiter,
    realtime::RealtimeHub, sheerid::SheerIdClient, state::AppState, storage::Storage,
};
use sqlx::postgres::PgPoolOptions;
use std::sync::Arc;
use std::time::Duration;
use tracing::info;
use tracing_subscriber::{EnvFilter, fmt};

#[tokio::main]
async fn main() -> Result<()> {
    let _ = dotenvy::dotenv();

    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("info,hayoncampus_server=debug,sqlx=warn"));
    fmt().with_env_filter(filter).init();

    let cfg = Arc::new(Config::from_env()?);

    let db = PgPoolOptions::new()
        .max_connections(15)
        .connect(&cfg.database_url)
        .await?;

    sqlx::migrate!("./migrations").run(&db).await?;
    info!("Database migrations applied");

    let crypto = Crypto::new(cfg.data_encryption_key, cfg.blind_index_key);
    let storage = Storage::from_config(&cfg)?;
    let mailer = Mailer::from_config(&cfg);
    let sheerid = SheerIdClient::from_config(&cfg);
    let realtime = Arc::new(RealtimeHub::new());
    let rate_limiter = Arc::new(RateLimiter::new());

    // Periodic cleanup of stale rate-limit buckets.
    let rl_bg = rate_limiter.clone();
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_secs(300));
        loop {
            interval.tick().await;
            rl_bg.prune_older_than(Duration::from_secs(600));
        }
    });

    let bind_addr = cfg.bind_addr;
    let state = AppState {
        db,
        config: cfg,
        crypto,
        storage,
        mailer,
        sheerid,
        realtime,
        rate_limiter,
    };

    let app = build_router(state);
    let listener = tokio::net::TcpListener::bind(bind_addr).await?;
    info!(%bind_addr, "HayonCampus server listening");
    axum::serve(listener, app).await?;
    Ok(())
}
