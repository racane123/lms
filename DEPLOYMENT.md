# Deployment

## Requirements

- Node.js 20+ (or Docker), PostgreSQL 14+
- A domain with HTTPS (the app sets HSTS in production)
- **Persistent storage for uploads.** The default `local` driver writes to `UPLOAD_DIR`; on serverless hosts (e.g. Vercel) this will not persist. Implement the S3 driver first (see FUTURE_ROADMAP.md §8) or use a VPS/container host with a volume.

## 1. Configure

Copy `.env.example` and set at least:

| Variable | Notes |
|---|---|
| `DATABASE_URL` | Production Postgres URL |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32`; keep it stable and secret |
| `BETTER_AUTH_URL` | Public base URL, e.g. `https://lms.example.com` |
| `DEFAULT_ORG_SLUG` / `DEFAULT_ORG_NAME` | Your workspace |
| `UPLOAD_DIR` | Absolute path on a persistent volume |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Used once by bootstrap (12+ characters) |

Never set `DISABLE_AUTH_RATE_LIMIT` in production, and never run `db:seed` there.

## 2. Option A: Docker Compose (single server)

```bash
export DB_PASSWORD='choose-a-strong-password'
export BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
export APP_URL='https://lms.example.com'
docker compose up -d --build        # runs `prisma migrate deploy` on start
```

Create the first administrator once, from a machine that can reach the database:

```bash
DATABASE_URL='postgresql://lms:<password>@<host>:5432/lms' \
BETTER_AUTH_SECRET="$BETTER_AUTH_SECRET" \
ADMIN_EMAIL='you@example.com' ADMIN_PASSWORD='a-long-passphrase' \
npm run db:bootstrap
```

Put a reverse proxy in front for HTTPS, for example Caddy:

```
lms.example.com {
  reverse_proxy localhost:3000
}
```

## 3. Option B: Node process

```bash
npm ci
npx prisma migrate deploy
npm run build
npm run db:bootstrap      # first run only
npm run start             # behind a reverse proxy; run under systemd/pm2
```

(With `output: "standalone"` you can also run `node .next/standalone/server.js` after copying `.next/static` and `public` beside it.)

## 4. Verify

- `GET /api/health` returns `{"status":"ok"}`
- Log in as the administrator, open **Settings**, set the platform name, and decide whether registration stays open
- Create a course, upload a thumbnail, and confirm it displays (tests the storage volume)
- Run the smoke checklist in TESTING.md

## 5. Operations

- **Backups:** nightly `pg_dump`, **plus** a backup of the uploads volume. They must be restored together.
- **Updates:** deploy the new image/build; `prisma migrate deploy` applies migrations. Take a backup first.
- **Logs:** application logs go to stdout. Password-reset emails currently print to the log until you configure a provider in `src/lib/email.ts`.
- **Security checklist:** HTTPS only; strong `BETTER_AUTH_SECRET`; database not publicly exposed; restrict who can reach `/api/health` details if you extend it; keep dependencies updated (`npm audit`).

## Known deployment limitations

- Local file storage and the in-memory rate limiter assume a **single app instance**.
- Email is a console stub until a provider is wired in.
