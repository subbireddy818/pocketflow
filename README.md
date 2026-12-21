# PocketFlow — Personal Monthly Expense Tracker

Multi-user personal expense tracker with **Username & Password** login, **Create Account**, `Year > Month > Date > Hour` drill-down navigation, per-user customizable categories (`Petrol`, `Smokes`, `Food`, etc.), and automatic persistence.

## Running Locally

```powershell
node server.js
```

Open `http://127.0.0.1:3456` (or your LAN IP printed on startup for mobile access).

## Deploying on Vercel

- Static frontend assets are served from `public/`.
- `/api/*` requests are routed via `vercel.json` to `api/index.js`.
- **Database Persistence on Vercel**:
  - For permanent cloud persistence across deployments and devices, connect **Upstash Redis** (or **Vercel KV**) in your Vercel project Integrations / Environment Variables (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` or `KV_REST_API_URL` + `KV_REST_API_TOKEN`).
  - Without KV env vars, Vercel falls back to `/tmp/pocketflow-data/db.json` (temporary per-instance storage).
