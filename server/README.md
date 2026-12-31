# HayonCampus Community Server (Rust)

Axum + Tokio + SQLx + PostgreSQL API for the HayonCampus students-only community app.

## Local development

1. Copy `.env.example` to `.env` and fill in 32-byte base64 secrets for `DATA_ENCRYPTION_KEY` and `BLIND_INDEX_KEY`.
2. Ensure PostgreSQL is running and `DATABASE_URL` points to an empty database. Migrations run automatically on startup.
3. Run:
   ```bash
   cargo run
   ```

The server listens on `BIND_ADDR` (default `127.0.0.1:8080`) and serves `/healthz` and `/api/*`.

## Privacy guarantees

- Emails are encrypted at rest with AES-256-GCM (`DATA_ENCRYPTION_KEY`) and looked up via an HMAC-SHA256 blind index (`BLIND_INDEX_KEY`).
- Passwords use Argon2id.
- All uploaded images (avatars, banners, post media) are decoded and re-encoded server-side, stripping all EXIF/GPS/XMP metadata.
- SheerID verification stores only `tracking_id`, `provider_verification_id`, and `status` — never real name, date of birth, or university.
- Private DMs are accessible only to participants; moderator access to a reported DM is written to `moderation_actions`.

## Switching to production providers

- **SheerID**: set `SHEERID_MODE=sheerid`, `SHEERID_PROGRAM_ID`, `SHEERID_ACCESS_TOKEN`.
- **Email (Resend)**: set `MAIL_MODE=resend`, `RESEND_API_KEY`, `MAIL_FROM`.
- **Media (Cloudflare R2 / S3)**: set `STORAGE_MODE=s3`, `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
- **Deployment**: build with `Dockerfile` and deploy to Google Cloud Run, Fly.io, Render, or Railway.
