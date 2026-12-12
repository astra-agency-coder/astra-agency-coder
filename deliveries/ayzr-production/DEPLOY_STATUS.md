# AYZR — Production Status

**Date:** 2026-12-12 · **Version:** 3.0.0

## Live URLs (public)

| Surface | URL |
|---|---|
| Admin dashboard | https://work-1-lkpxywjdeyhpzogp.prod-runtime.all-hands.dev/login |
| REST API | https://work-1-lkpxywjdeyhpzogp.prod-runtime.all-hands.dev/api/ |
| Realtime (Socket.IO) | wss://work-1-lkpxywjdeyhpzogp.prod-runtime.all-hands.dev/socket.io/ |
| Android APK | https://work-1-lkpxywjdeyhpzogp.prod-runtime.all-hands.dev/download/AYZR-latest.apk |

## Credentials (seeded — change before real launch)

| Role | Email | Password |
|---|---|---|
| SUPER_ADMIN | admin@ayzr.app | `AYZR-Admin-2024!` |
| ANALYST | analyst@ayzr.app | `AYZR-Analyst-2024!` |
| SUPPORT_AGENT | support@ayzr.app | see `backend/.env` |

## Verified end-to-end (through the public gateway)

- Login → JWT issued, admin session persists in browser.
- 11/11 authenticated endpoints return `200`.
- CORS preflight returns `access-control-allow-origin` for the public origin.
- Socket.IO authenticated connection + channel subscribe works.
- Signal CRUD: create → list → delete verified against PostgreSQL.
- Daily report PDF generated (`application/pdf`, 16 KB).
- APK download served (52.4 MB), checksum published.

## Stack

| Component | Path | Port |
|---|---|---|
| Backend (NestJS + Prisma + PostgreSQL) | `backend/` | 4000 |
| Admin dashboard (Next.js 14) | `admin_dashboard/` | 3000 |
| Gateway (nginx) | `infrastructure/nginx/ayzr.conf` | 12000 |

Start everything with `./start-all.sh`.

## Known gaps

- Firebase push disabled — `FIREBASE_SERVICE_ACCOUNT_JSON` empty.
- APK signed with the debug key; replace with a release keystore before store upload.
- Redis is optional; drip campaigns degrade gracefully without it.
