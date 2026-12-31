# syntax=docker/dockerfile:1
FROM rust:1.86-slim-bookworm AS builder
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends pkg-config libssl-dev && rm -rf /var/lib/apt/lists/*

COPY Cargo.toml Cargo.lock* ./
COPY migrations ./migrations
COPY src ./src

RUN cargo build --release

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 10001 appuser
WORKDIR /app

COPY --from=builder /app/target/release/hayoncampus-server /usr/local/bin/hayoncampus-server
RUN mkdir -p /app/data/media && chown -R appuser:appuser /app

USER appuser
ENV PORT=8080
EXPOSE 8080
CMD ["hayoncampus-server"]
