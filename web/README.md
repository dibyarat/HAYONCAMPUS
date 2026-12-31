# HayonCampus Web Frontend

React + TypeScript + Vite + Tailwind CSS v4 frontend for the **HayonCampus** verified student community app.

## Prerequisites

- Node.js 20+
- Running HayonCampus Rust backend on `http://localhost:8080` (for local development)

## Setup

```bash
cd web
npm install
cp .env.example .env.local
npm run dev
```

The Vite dev server runs at `http://localhost:5173` and proxies `/api` (including WebSocket `/api/ws` with `ws: true`) to `http://localhost:8080`.

## Scripts

- `npm run dev` — Start Vite development server with `/api` proxy
- `npm run typecheck` — Run TypeScript type-checking (`tsc -b --noEmit`)
- `npm run lint` — Run `oxlint` linter
- `npm run build` — Type-check and build production bundle into `dist/`
- `npm run preview` — Preview the production build locally

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `VITE_WS_URL` | Optional | Full WebSocket URL for realtime events (e.g. `wss://api.hayoncampus.in/api/ws`). When omitted, the app connects to same-origin `/api/ws` (works with the Vite dev proxy). |

## Deployment (`vercel.json`)

`vercel.json` rewrites `/api/:path*` to `https://api.hayoncampus.in/api/:path*` and falls back all other routes to `/index.html` for SPA routing.

- Update the `/api/:path*` destination in `web/vercel.json` if your production backend is hosted at a different domain.
- Because Vercel rewrites do not proxy WebSockets, set `VITE_WS_URL` in your Vercel project environment variables to your backend's `wss://.../api/ws` endpoint.
