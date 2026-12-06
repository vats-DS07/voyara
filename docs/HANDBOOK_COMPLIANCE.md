# Voyara — Capstone Handbook Compliance Checklist

_Source: Capstone Project Handbook (Full-Stack Web Development), Project 7 — Travel Planning & Booking Platform, §1 common
requirements and §9 evaluation checklist. Re-assessed 6 December 2026 (latest: 14:40 IST, after the push and redeploy) after the handover verification with the
least-privilege database user, and again after the audit fixes and live deployment (TEST_REPORT, top section)._

| Mark | Meaning |
|---|---|
| **COMPLETE** | Implemented and verified by an executed test (see `TEST_REPORT.md`) |
| **PARTIALLY COMPLETE** | Some of it works; what is missing is stated |
| **NOT COMPLETE** | Not done |
| **NOT VERIFIED** | Done, but not tested |

The React frontend now uses the Express API by default (`VITE_USE_MOCK` unset). Every row below refers to the real
API + MongoDB Atlas unless it says otherwise.

---

## A. Common technical requirements (§1)

| Requirement | Status | Evidence |
|---|---|---|
| React + Tailwind, responsive, component-based UI | **COMPLETE** | React 19, Vite, Tailwind 4; responsive checks at 1440/768/390/360 px (TEST_REPORT Part B) and API-mode page checks (Part A) |
| Client-side validation | **COMPLETE** | Every form validates before sending |
| Node + Express REST API | **COMPLETE** | `server/` — Express 5, 13 route files, ~100 endpoints; 184/184 API checks on fresh data; handover run 176 PASS, 0 FAIL, 14 BLOCKED (test-data limitation, not defects; database deliberately not reset) |
| Business logic, validation, error handling, authorisation on the server | **COMPLETE** | Controllers validate every write; central error handler; `protect` + `authorize` + owner-scoped queries |
| MongoDB + Mongoose models with references and validation | **COMPLETE** | 14 models in `server/models/` with refs, enums, min/max, regex and unique indexes |
| Seed / demo data | **COMPLETE** | `npm run seed` / `npm run seed:reset` — 104 documents, bcrypt-hashed demo passwords |
| JWT access token | **COMPLETE** | `utils/token.js`, verified in `middleware/authMiddleware.js`; invalid/missing token → 401 (tested) |
| bcrypt password hashing | **COMPLETE** | `models/User.js` pre-save hook (cost 12); hash never returned (tested: no `password` in any response) |
| Git + GitHub with meaningful commits | **COMPLETE** | Private repository `vats-DS07/voyara`, 4 commits on `main` (initial project, server fixes, client fixes, documentation), pushed 6 December 2026; `server/.env` is not in the repository |
| Postman API testing | **PARTIALLY COMPLETE** | Collection with 104 requests and tests in `docs/postman/`; validated and its requests replayed against the live API (97 PASS, 0 FAIL, 7 BLOCKED). Not yet run inside the Postman app — do this and take a screenshot of the Runner |
| Deployment (Vercel + Render + Atlas) or local run guide | **COMPLETE** | Live: https://voyara-dun.vercel.app (Vercel) + https://voyara-api-28ni.onrender.com/api (Render) + Atlas; 27/27 live API checks and 36/36 responsive checks passed. Local one-click start also works |

## B. Mandatory implementation checklist (§1)

| Requirement | Status | Evidence |
|---|---|---|
| Registration, login, logout | **COMPLETE** | Register (traveller/partner; admin rejected), login, wrong password 401, suspended 403, logout clears the token |
| Secure password hashing | **COMPLETE** | bcrypt; change and reset password re-hash |
| JWT/session handling | **COMPLETE** | Bearer token on every request; expired/invalid token → 401 → the app signs out |
| Protected pages | **COMPLETE** | Route guards in React **and** server-side checks |
| Clear error messages | **COMPLETE** | API returns `{ message, errors }`; field errors appear under inputs |
| ≥2 meaningful roles | **COMPLETE** | Traveller, Travel partner, Admin |
| Permissions enforced on backend routes, not only hidden controls | **COMPLETE** | Tested: traveller → admin/partner routes 403; partner → traveller routes 403; other users' trips, bookings, packages, expenses, notifications → 404 |
| CRUD with confirmation before deletion | **COMPLETE** | Trips, items, expenses, saved travellers, packages, departures, destinations, notifications, reviews — confirm dialogs in the UI |
| Persist users and data in a database, not localStorage | **COMPLETE** | All data in MongoDB Atlas; survives page reloads and API restarts (tested again with `voyara_app`). Only the JWT is kept in the browser |
| Validate on frontend **and** backend; empty, invalid, duplicate | **COMPLETE** | Server rejects invalid input with field keys; duplicates: email, destination name, departure date, booking per departure, idempotency key, review per booking, saved-traveller name |
| Responsive layout, loading and empty states, notifications, pagination and filtering | **COMPLETE** | Server-side pagination and filters on all large lists |
| No plain-text passwords; secrets in env vars; private records restricted | **COMPLETE** | Secrets only in `server/.env` and the Render/Vercel dashboards; least-privilege DB user; owner-scoped queries; old tokens rejected after a password change; helmet headers; ids validated before queries (21/21 database checks) |
| Consistent navigation, reusable components, clean structure, no critical console errors | **COMPLETE** | 0 console errors on all 57 traveller, partner, admin and public pages in API mode; backend lint clean |

## C. Minimum pages (§1)

All **COMPLETE**: landing, listings, register/login, forgot/reset password (no email service — link printed in the API
terminal in development), three role dashboards, create/edit forms, detail pages, profile, 404/error states.

## D. Project 7 — required functional modules

| Module | Status | Detail |
|---|---|---|
| **Auth & traveller profile** (saved travellers/preferences, protected booking pages) | **COMPLETE** | Interests drive recommendations; saved travellers CRUD with duplicate check |
| **Destination discovery** (images, descriptions, best time, categories, search/filter) | **COMPLETE** | Search, category, region, month, featured, sort, pagination, suggestions — all server-side |
| **Trip planning & itinerary** (destination, dates, travellers; day-wise activities, notes, places; edit/reorder) | **COMPLETE** | Create/edit/delete trips; add, edit, move between days, reorder (bulk write), delete items; budget and expenses |
| **Packages & services** (price, inclusions, availability, images) | **PARTIALLY COMPLETE** | Partner CRUD, departures with seat limits, admin moderation. Images are chosen from a licensed photo library or given as URLs; **no file upload** |
| **Booking/request flow** (select package and dates, validate availability, reference and status) | **COMPLETE** | Server checks seats, group size, open/past departures, duplicates; `VYR-XXXX-XXXX` reference; status history |
| **Payment simulation** (mock, clear status, no card details) | **COMPLETE** | `POST /payments/mock` success/failure; atomic seat reservation; no card fields anywhere |
| **Booking management** (traveller cancels; provider confirms/rejects; admin manages) | **COMPLETE** | Cancel unpaid, cancellation requests with policy refund, partner decisions, admin transitions with audit note |
| **Reviews, saved items & admin** | **COMPLETE** | Reviews only for completed bookings, moderation recalculates ratings; saved items; admin users/destinations/packages/bookings/reviews/reports/settings |

## E. Project 7 — pages expected

All **COMPLETE** (home, destination and package listing/details, trip planner, itinerary view/edit with map and PDF,
login/register, traveller dashboard, checkout, booking details, my trips/bookings, provider dashboard, admin dashboard,
reviews, profile/settings).

## F. Collections

| Collection | Status |
|---|---|
| User, Destination, Package, Trip, ItineraryItem, Booking, Review | **COMPLETE** — Mongoose models in `server/models/` |
| Extra: SavedItem, Notification, Expense, Activity, Message, Settings, Subscriber | **COMPLETE** |

## G. End-to-end workflow (Project 7)

| Step | Status (real API + Atlas) |
|---|---|
| Admin adds destination; partner adds package; admin publishes | **COMPLETE** (tested) |
| Traveller registers and explores | **COMPLETE** (tested) |
| Creates trip and itinerary | **COMPLETE** (tested) |
| Selects package and dates, requests, pays (mock) | **COMPLETE** (tested, including the last-seat race) |
| Partner confirms | **COMPLETE** (tested) |
| Traveller views booking and its trip itinerary | **COMPLETE** (tested: trip created from booking with the package's day plan) |
| Completion, then review | **COMPLETE** (tested on fresh demo data with a completed seeded booking; in the handover run the new-review checks were BLOCKED because that booking had already been reviewed, and the existing data is kept on purpose. For the viva, explain it with an existing reviewed booking and the moderation page) |

## H. Rubric — remaining risk (10 marks)

| Criterion | Marks | Status |
|---|---|---|
| Authentication, roles, traveller/provider dashboards | 1.5 | Done and tested |
| Destination and package discovery/details | 2 | Done and tested |
| Trip planner, itinerary and booking workflow | 3 | Done and tested |
| Booking management, database/API and validation | 2 | Done and tested |
| Responsive UI, usability and demo quality | 1.5 | Done; demo rehearsal on your PC recommended |

## I. Final evaluation and viva checkpoints (§9)

| Checkpoint | Status |
|---|---|
| Application walkthrough | **COMPLETE** — works end to end on the local PC with Atlas |
| Role-based access (dashboards **and backend routes/records**) | **COMPLETE** |
| Database persistence (refresh and data remains) | **COMPLETE** |
| API testing (Postman) | **PARTIALLY COMPLETE** — collection ready in `docs/postman/` and replayed; run it once in the Postman app for a screenshot |
| Validation and error handling (invalid, duplicate, missing, unauthorised) | **COMPLETE** |
| Code understanding (components, models, controllers, middleware, routes) | See `docs/VIVA_GUIDE.md` — **you** must be able to explain it |
| Git and deployment | **COMPLETE** — 4 meaningful commits pushed; Render and Vercel redeployed `f2b8405` automatically and both are live |

## J. Academic integrity and submission (§9)

| Item | Status |
|---|---|
| You can explain all submitted code | **NOT VERIFIED** — study `docs/VIVA_GUIDE.md` and the commented code |
| Cite libraries, templates and assets; disclose assistance as your university requires | **PARTIALLY COMPLETE** — README "Credits and acknowledgements" lists the libraries, Unsplash photos, OpenStreetMap tiles and states that Claude (AI assistant) helped; **you must edit that paragraph** to describe your own contribution accurately |
| No `.env`, keys or passwords committed | **COMPLETE** — staged file list checked before the first commit; `server/.env` absent from GitHub |
| Realistic sample data, no real personal or payment data | **COMPLETE** — fictional `.demo` accounts, mock payments only |
| README, schema, API list, demo credentials | **COMPLETE** — README now also has problem statement, objectives, architecture, model overview, limitations and future scope. Traveller and partner credentials are in the README; if the pending admin-login change is approved, give the admin credentials to the examiner privately (the handbook asks for credentials for each role) |
| Live deployment link | **COMPLETE** — https://voyara-dun.vercel.app |
