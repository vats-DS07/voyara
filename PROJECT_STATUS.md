# VOYARA — Project Status

_Updated 6 December 2026 (handover verification)._

**Current state:** full-stack MERN application running locally. The React frontend uses the Express API by default, and all
data is stored in MongoDB Atlas (free cluster `Cluster0`, AWS Mumbai, database `voyara`). The API connects with a
**least-privilege database user** (`voyara_app`, `readWrite` on `voyara` only). Phases 1–6 are done. The project is ready to
put on GitHub, but it has **not** been pushed or deployed.

## Environment

| Item | Value |
|---|---|
| Project folder | `D:\Semester things-3\Backend\VOYARA` |
| PC | Windows 11, ARM64 — Node.js 24.14.0, npm 11.9.0, Git 2.52.0, VS Code |
| Database | MongoDB Atlas M0 (free), AWS Mumbai. App user `voyara_app` = `readWrite@voyara`. The old full-administrator app user has been deleted |
| Start | Double-click `start-voyara.bat`, or `npm run dev` in `server/` and `client/` |
| Secrets | `server/.env` only (git-ignored). Never paste them into chat, documents or commits |

## What works (tested — see `docs/TEST_REPORT.md`)

- **Handover run as `voyara_app`:** 176 PASS, 0 FAIL, 14 BLOCKED out of 190 API checks — accepted as sufficient. The 14
  BLOCKED are one test-data limitation (no completed booking without a review is left), not defects. The database will not be
  reset, to keep the existing reviews and data. No application defects found.
- Database read/write as `voyara_app`; sign-in for all three roles; role and ownership checks (403/404); bookings, seat limits
  and the simultaneous last-seat payment race; cancellations and refunds; admin moderation.
- The API reconnects after a restart and the data is still there.
- Postman collection: 104 requests with tests (`docs/postman/`). Same requests replayed against the live API: 97 PASS, 0 FAIL,
  7 BLOCKED (same review cause).
- No credentials in any project file; `.env` files are git-ignored.
- Earlier: 184/184 API checks on fresh data, all 57 pages load real data with 0 console errors, browser click-throughs.

## Not verified / not done

| Item | Status |
|---|---|
| 14 review checks on fresh data | BLOCKED — test-data limitation. Not unblocked on purpose: the only way is a full reset, which would delete the existing reviews |
| Which review the QA reply text landed on (TEST_REPORT Part 0, check #133) | To check when the API is running |
| `npm run test:api` in a terminal | Same code ran in the browser; a Node run in a terminal is not verified |
| Postman app / Newman run | Not verified (collection validated and its requests replayed) |
| Git repository and GitHub | Not created — steps in `docs/DEPLOYMENT.md` |
| Deployment (Render + Vercel) | Not done — `render.yaml` and steps ready in `docs/DEPLOYMENT.md` |
| Email (password reset) | No email service; in development the reset link is printed in the API terminal |
| Image upload | Not built — images come from the photo library / URLs |
| Rate-limit lockout | Configured (10 failed attempts / 15 min), not triggered in tests |
| Screenshots in README | Not added |
| Dark/light theme (bonus) | Not built |

## Known limitations

1. The JWT is stored in `localStorage` (simple and common for student projects; httpOnly cookies would be stronger against XSS).
2. Seats are reserved at payment time, not when the unpaid booking is created, so an unpaid booking can fail at payment if the
   departure fills up meanwhile (the traveller sees a clear 409 message).
3. `complete-past` is run by an admin button, not on a schedule.
4. The optional browser-only preview (`VITE_USE_MOCK=true`) still ships in the client bundle; it is off by default.
5. Running `npm run test:api` or the Postman collection adds QA records (archived packages, test users, contact messages).
   Neither changes existing reviews or bookings.

## Useful commands

```bash
cd server
npm run dev          # API on http://localhost:5000/api
npm run db:check     # shows the database user and roles (never the password), tests read/write
npm run db:user      # change the database user/password in server/.env (or double-click change-database-user.bat)
npm run test:api     # end-to-end API checks (API must be running); never changes existing reviews or bookings
npm run seed         # demo data only if the database is empty
npm run seed:reset   # DELETES ALL VOYARA DATA incl. reviews and bookings — do not run (owner decision)

cd client
npm run dev          # website on http://localhost:5173
npm run build        # production build
```

## Documents

`README.md` (setup, demo accounts) · `server/README.md` (backend structure) · `docs/API_SPECIFICATION.md` ·
`docs/DATABASE_DESIGN.md` · `docs/FRONTEND_INTEGRATION.md` · `docs/BACKEND_ROADMAP.md` · `docs/TEST_REPORT.md` ·
`docs/HANDBOOK_COMPLIANCE.md` · `docs/VIVA_GUIDE.md` · `docs/USER_JOURNEYS.md` · `docs/DEPLOYMENT.md` · `docs/postman/`
