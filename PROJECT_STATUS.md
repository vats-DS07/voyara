# VOYARA — Project Status

_Updated 6 December 2026 (after the audit fixes and deployment)._

**Current state:** full-stack MERN application, **deployed**. The React website runs on Vercel and calls the Express API on
Render, which stores everything in MongoDB Atlas (database `voyara`, least-privilege user `voyara_app`).

| | Address |
|---|---|
| Website | https://voyara-dun.vercel.app |
| API | https://voyara-api-28ni.onrender.com/api (health: `/api/health`) |
| Repository | Private GitHub `vats-DS07/voyara`, branch `main` |

The live site runs the last pushed commit. The audit fixes listed in `docs/TEST_REPORT.md` are saved in the project folder
and go live automatically after they are committed and pushed.

## Environment

| Item | Value |
|---|---|
| Project folder | `D:\Semester things-3\Backend\VOYARA` |
| PC | Windows 11, ARM64 — Node.js 24.14.0, npm 11.9.0, Git 2.52.0, VS Code |
| Database | MongoDB Atlas M0 (free), AWS Mumbai. App user `voyara_app` = `readWrite@voyara`. Network Access: home IP + `0.0.0.0/0` (Render) |
| Local start | Double-click `start-voyara.bat`, or `npm run dev` in `server/` and `client/` |
| Secrets | `server/.env` locally; Render and Vercel dashboards in production. Never in Git, chat or documents |

## What works (tested — see `docs/TEST_REPORT.md`)

- Audit fixes: payment double-submit protection, token invalidation after password change, id and type validation,
  `maxPrice`/`month` validation, helmet headers, registration rate limit. Offline checks **19 / 19**, database checks on the
  fixed code **21 / 21**, full booking → payment → cancellation workflow with simultaneous-payment races **46 / 46**.
- Live deployment (current commit): **27 / 27** API checks with QA accounts; website pages load live data;
  **36 / 36** page-width checks at 390 px and 768 px.
- Earlier on 6 December (restricted DB user): 176 PASS, 0 FAIL, 14 BLOCKED API checks; 57 pages with 0 console errors.

## Not verified / not done

| Item | Status |
|---|---|
| New review + moderation on QA data | BLOCKED: needs a completed booking, and departures cannot be in the past |
| Live site with the fixes | After you push (Render and Vercel redeploy automatically) |
| 14 review checks on fresh data | BLOCKED by design: the database is kept, not reset |
| Postman app / Newman run | Not run in the Postman app (collection validated and replayed) |
| Email (password reset) | No email service; in development the reset link is printed in the API terminal |
| Image upload | Not built — images come from the photo library / URLs |

## Known limitations

1. The JWT is stored in `localStorage` (httpOnly cookies would be stronger against XSS).
2. Seats are reserved at payment time, not when the unpaid booking is created.
3. `complete-past` is an admin button, not a schedule.
4. The optional browser-only preview (`VITE_USE_MOCK=true`) still ships in the client bundle; it is off by default.
5. Render free plan sleeps when idle (first request up to a minute); API in Oregon, database in Mumbai (≈1 s per call).

## Useful commands

```bash
cd server
npm run dev          # API on http://localhost:5000/api
npm run db:check     # database user and roles (never the password), read/write test
npm run test:api     # end-to-end API checks (API must be running; uses demo accounts, adds QA records)
npm run seed         # demo data only if the database is empty
npm run seed:reset   # DELETES ALL VOYARA DATA incl. reviews and bookings — do not run (owner decision)

cd client
npm run dev          # website on http://localhost:5173
npm run build        # production build
```

## Documents

`README.md` · `server/README.md` · `docs/API_SPECIFICATION.md` · `docs/DATABASE_DESIGN.md` · `docs/FRONTEND_INTEGRATION.md` ·
`docs/BACKEND_ROADMAP.md` · `docs/TEST_REPORT.md` · `docs/HANDBOOK_COMPLIANCE.md` · `docs/VIVA_GUIDE.md` ·
`docs/USER_JOURNEYS.md` · `docs/DEPLOYMENT.md` · `docs/postman/` · `docs/screenshots/`
