# VOYARA — Final Submission Report

_K.R. Mangalam University · Capstone Project Handbook, Project 7 (Travel Planning & Booking Platform), 10 marks._
_Prepared 6 December 2026. Source of requirements: handbook pages 1–3 (common requirements), 8 (Project 7) and 9 (evaluation,
viva and submission checklist). Detailed evidence: [`TEST_REPORT.md`](TEST_REPORT.md) and
[`HANDBOOK_COMPLIANCE.md`](HANDBOOK_COMPLIANCE.md)._

**Verdict: READY AFTER MY ACTION** — every required feature is built and tested, but a few submission items depend on the
student (see "Steps before submitting").

---

## 1. Completion

**94 %** = (35 complete + 3 partial × 0.5) ÷ 39 mandatory handbook items. "Not verified" items count as 0.

| Status | Items |
|---|---|
| COMPLETE (35) | Everything in section 2 not listed below |
| PARTIALLY COMPLETE (3) | Postman (collection ready and replayed, not yet run in the Postman app) · package images (photo library or URL, no file upload) · AI-assistance disclosure (statement added; the student must edit it) |
| NOT VERIFIED (1) | The student's own ability to explain the code — only the student can do this |

## 2. Handbook checklist

| # | Requirement (handbook page) | Status | Evidence |
|---|---|---|---|
| 1 | React, responsive, component-based UI (p.1) | COMPLETE | React 19 + Tailwind 4; responsive checks 36/36 |
| 2 | Client-side validation (p.1) | COMPLETE | Every form validates before sending |
| 3 | Express REST APIs, business logic, error handling (p.1) | COMPLETE | 13 route files; central error handler |
| 4 | MongoDB + Mongoose models, references, validation (p.1) | COMPLETE | 14 models in `server/models/` |
| 5 | Seed / demo data (p.1) | COMPLETE | `npm run seed` (never run `seed:reset` on the live database) |
| 6 | JWT access token (p.1) | COMPLETE | `utils/token.js`, `middleware/authMiddleware.js` |
| 7 | bcrypt password hashing (p.1) | COMPLETE | `models/User.js` pre-save hook, cost 12 |
| 8 | Register, login, logout, clear errors (p.2) | COMPLETE | Tested; wrong password 401, suspended 403 |
| 9 | Protected pages (p.2) | COMPLETE | `/traveller`, `/partner`, `/admin` redirect to sign-in on the live site |
| 10 | ≥2 roles, enforced on backend routes (p.2) | COMPLETE | Traveller, Partner, Admin; 401/403/404 checks |
| 11 | CRUD with confirmation before deletion (p.2) | COMPLETE | Confirm dialogs (`ConfirmContext`) |
| 12 | Data persisted in the database, not localStorage (p.2) | COMPLETE | All data in Atlas; only the token is in the browser |
| 13 | Frontend and backend validation; empty, invalid, duplicate (p.2) | COMPLETE | Field errors from the API; 409 on duplicates |
| 14 | Loading/empty states, notifications, pagination/filters (p.2) | COMPLETE | Server-side pagination on all large lists |
| 15 | No plain-text passwords, secrets in env vars, private records restricted (p.2) | COMPLETE | `.env` ignored; owner-scoped queries |
| 16 | Code quality, no critical console errors (p.2) | COMPLETE | 0 console errors on live public pages; lint 0 errors |
| 17 | Minimum pages incl. forgot/reset, dashboards, profile, 404 (p.2) | COMPLETE | All present |
| 18 | Git + GitHub, meaningful commits (p.2) | COMPLETE | 4 commits on `main` |
| 19 | Postman API testing (p.2, p.9) | PARTIAL | `docs/postman/` — run it once in the Postman app |
| 20 | Deployment (p.2) | COMPLETE | Vercel + Render + Atlas, live |
| 21 | Auth & traveller profile, saved travellers/preferences (p.8) | COMPLETE | Interests, saved travellers CRUD |
| 22 | Destination catalogue: images, descriptions, best time, categories, search/filter (p.8) | COMPLETE | Verified live on all 14 destinations |
| 23 | Trip with destination, dates, travellers; day-wise items; edit/reorder (p.8) | COMPLETE | Drag and arrow reorder, `bulkWrite` |
| 24 | Packages with price, inclusions, availability, images (p.8) | PARTIAL | All present; images by library/URL, no upload |
| 25 | Booking request, availability check, reference and status (p.8) | COMPLETE | `VYR-XXXX-XXXX`, status history |
| 26 | Payment simulation, clear test status, no card details (p.8) | COMPLETE | `POST /payments/mock`; no card fields |
| 27 | Booking management: cancel, provider confirm/reject, admin status (p.8) | COMPLETE | Tested in the 46-step workflow |
| 28 | Reviews of completed trips, saved destinations, admin management and reports (p.8) | COMPLETE | Reviews only after completion; CSV export |
| 29 | Project 7 pages (p.8) | COMPLETE | All 14 page types present |
| 30 | Suggested collections (p.8) | COMPLETE | All 7 + 7 supporting |
| 31 | End-to-end workflow (p.8) | COMPLETE | Tested on fresh data; see step 4 below for the live review demo |
| 32 | README with overview, features, stack, setup, env names (p.2) | COMPLETE | Now also problem statement, objectives, architecture, models, limitations |
| 33 | Live deployment link (p.2) | COMPLETE | https://voyara-dun.vercel.app |
| 34 | Schema/model overview and API list (p.2) | COMPLETE | `DATABASE_DESIGN.md`, `API_SPECIFICATION.md` |
| 35 | Demo credentials for each role (p.2) | COMPLETE | In the README now; see step 1 if the admin change is approved |
| 36 | Student can explain the code and three API routes (p.2, p.9) | NOT VERIFIED | Student's preparation |
| 37 | Cite libraries, templates, assets; integrity (p.9) | PARTIAL | README credits; edit the AI-assistance paragraph |
| 38 | No `.env` or credentials in GitHub (p.9) | COMPLETE | `server/.env` returns 404 on GitHub |
| 39 | Realistic, non-personal sample data (p.9) | COMPLETE | Fictional `.demo` accounts, mock payments |

## 3. Tests and results

| Test | Where it ran | Result |
|---|---|---|
| **Live** API read-only checks (health, 401 without token, forged token, search, filters, 400 validation, 404s, data unchanged) | Live Render API, 6 Dec, this pass | **23 PASS / 0 FAIL** |
| **Live** public pages (17 routes: content, broken images, console errors, 404 page, protected-route redirects) | Live Vercel site, this pass | **17 PASS**, 0 broken images, 0 console errors |
| Security headers (Helmet, no `X-Powered-By`) | Live Render API, after deploy | PASS |
| Frontend production builds (API mode and preview mode) | Workspace | **2 PASS** |
| Lint (oxlint) | Workspace | Client: 0 errors, 10 warnings (style) · Server: 0 |
| Admin account page, sign-in page and role permissions: admin name and password change (wrong current password, weak password, old password rejected, new one works), menu links, `/admin/settings` still platform settings, traveller and partner sign-in and settings unchanged, both blocked from `/admin/account`, signed-out redirect, 390 px layout | **Workspace** build, preview mode (browser-only data, no database) | **25 PASS** |
| Admin account page against the real API | — | **NOT VERIFIED** — no MongoDB in the workspace, and the page is not deployed yet. It uses the existing `GET/PATCH /api/users/me` and `PATCH /api/auth/change-password`, which are unchanged and open to every signed-in role |
| Booking → payment → cancellation workflow incl. same-booking ×3 and last-seat races | Fixed code, local API → Atlas as `voyara_app`, 6 Dec | **46 PASS / 0 FAIL** |
| Payment, token and validation fix tests | Same | **21 PASS / 0 FAIL** |
| Offline unit checks | Workspace | **19 PASS** |
| Responsive checks (1440 / 768 / 390 / 360 px) | Live site | **36 PASS** |
| Full API suite on existing data (handover run) | Local API → Atlas | 176 PASS, 0 FAIL, **14 BLOCKED** (need fresh data; database deliberately not reset) |
| Postman collection replay | Live API | 97 PASS, 0 FAIL, **7 BLOCKED** |
| Signed-in checks on the **current live build** with a new QA traveller | — | **NOT VERIFIED** — the safety check refused live database writes in this pass; the same code passed locally against Atlas |
| Postman app run, other browsers, real phones | — | **NOT VERIFIED** |
| New review submitted on live data | — | **BLOCKED** — no completed, unreviewed booking exists (see step 4) |

## 4. Issues fixed (6 December)

Payment race on the same booking; old tokens valid after a password change; invalid ids and filters causing 500s; missing
Helmet headers and `X-Powered-By`; no sign-up rate limit; session lost after changing the password; home "read time" labels;
documentation brought up to date. Pending your approval: removal of the one-click admin sign-in and its published password,
and a new admin **My account** page (`/admin/account`) where an admin changes its own name, phone and password.

## 5. Issues remaining

| Priority | Issue | Who |
|---|---|---|
| High | The admin account still uses the same password as the public demo accounts, and its email can be found in the website's code. Removing the button hides the admin sign-in but does not lock it; only a separate admin password does | You, after deploy (step 1) |
| High | AI-assistance paragraph in the README must state your real contribution | You |
| Medium | A new review cannot be shown live without preparation (step 4) | You |
| Medium | Postman not yet run in the Postman app | You |
| Medium | Render free plan sleeps; first request can take ~1 minute | Warm it up before the demo |
| Low | QA test accounts (`@example.com`), an archived and a draft QA package remain in the database (no delete endpoint; not public) | Explain them if asked |
| Low | No image upload, no email service, token in `localStorage` | Documented limitations |
| Low | 10 frontend lint warnings (React fast-refresh and date-in-render style) | Optional |

## 6. Marks estimate (handbook rubric, p.8)

| Criterion | Max | Estimate | Evidence and risk |
|---|---:|---:|---|
| Authentication, roles and traveller/provider dashboards | 1.5 | 1.5 | Three roles, backend 401/403/404 checks, dashboards for each role |
| Destination and package discovery/details | 2 | 2 | Search, category, month, price filters; detail pages; verified live |
| Trip planner, itinerary and booking workflow | 3 | 2.75 | Fully tested; a live new review needs preparation |
| Booking management, database/API and validation | 2 | 1.75–2 | Full status workflow, atomic seats, validation; Postman not yet shown in the app |
| Responsive UI, usability and demo quality | 1.5 | 1.25–1.5 | 36/36 responsive checks; depends on a smooth live demo |
| **Total** | **10** | **9.25–9.75** | Realistic: **about 9.5**, if you can explain the code |

## 7. GitHub and deployment status

- GitHub: private `vats-DS07/voyara`, `main` at `f2b8405` (4 commits), no `.env`.
- Render API: `f2b8405` live, health `ok`. Vercel site: `f2b8405` production, Ready.
- Uncommitted, awaiting approval: commit 1, the admin account and sign-in change (`authService.js`, `Login.jsx`, `App.jsx`,
  `DashboardLayout.jsx`, `PlatformSettings.jsx`); commit 2, documentation (`README.md`, `docs/DATABASE_DESIGN.md`,
  `docs/TEST_REPORT.md`, `docs/DEPLOYMENT.md`, `docs/HANDBOOK_COMPLIANCE.md`, `docs/FINAL_SUBMISSION_REPORT.md`,
  `docs/postman/VOYARA.postman_collection.json`).

## 8. Submission documentation checklist

| Item | File |
|---|---|
| README (overview, problem, objectives, features, stack, architecture, setup, env names, API, models, demo accounts, links, limitations, credits) | `README.md` |
| Database schema / models | `docs/DATABASE_DESIGN.md` |
| API endpoint list | `docs/API_SPECIFICATION.md`, `docs/postman/` |
| Local setup | `README.md` → "Run it" |
| Deployment guide | `docs/DEPLOYMENT.md` |
| Test report | `docs/TEST_REPORT.md`, this file |
| Screenshots of the live app | `docs/screenshots/` |
| Handbook checklist | `docs/HANDBOOK_COMPLIANCE.md` |

## 9. Steps before submitting

1. **Approve and deploy the admin changes, then give the admin its own password.** The README no longer lists admin
   credentials, so give them to the examiner privately (the handbook asks for credentials for each role). After the deploy,
   sign in as admin, open **My account** and set a new admin password that differs from the public demo password. Only you should choose and
   type it.
2. **Edit the AI-assistance paragraph** in `README.md` → "Credits and acknowledgements" so it describes your own work truthfully.
3. **Approve the commit and push** of the pending changes; check that Render and Vercel redeploy.
4. **Prepare a live review (optional, 2–3 days ahead).** As partner, add a departure for tomorrow or a day before the viva
   (the app only allows dates after today); as traveller, book it and pay (demo); as partner, confirm. The day after the
   departure date, as admin use "Complete past trips"; the traveller can then
   write a review live. This adds new records only; nothing existing changes.
5. **Show Postman** without touching your live data: against the live API, send only read-only and permission requests
   (public lists, a request without a token → 401). Run the full collection only against a separate test database, because
   it changes some existing demo records. Keep a screenshot.
6. **On the day:** open `/api/health` a few minutes early so the API is awake; never run `npm run seed:reset`.
7. **Rehearse** the walkthrough and explaining the models, middleware, controllers and three API routes.
