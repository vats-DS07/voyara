# Voyara — Test Report

## Fixes and deployment — 6 December 2026, afternoon (latest)

PASS = executed and correct. FAIL = executed and wrong. BLOCKED = could not run safely. NOT VERIFIED = not run.

### Code fixes made after the pre-submission audit

| Fix | Files |
|---|---|
| Same-booking double payment: booking is claimed atomically (`paymentLockedAt`) before seats are reserved; seats rolled back if the booking cannot be completed; `outcome` must be `success`/`failure` | `server/controllers/paymentController.js`, `server/models/Booking.js` |
| Old JWTs rejected after a password change or reset (`passwordChangedAt` vs token `iat`); change-password returns a fresh token, which the client stores | `server/models/User.js`, `server/middleware/authMiddleware.js`, `server/controllers/authController.js`, `client/src/services/accountService.js`, `client/src/pages/shared/Settings.jsx` |
| Ids from request bodies validated with `mongoose.isValidObjectId` (payments, reviews, saved items) | `paymentController.js`, `reviewController.js`, `savedController.js` |
| Login and change-password reject non-string passwords (was 500) | `authController.js` |
| `maxPrice` and `month` filters validated (were 404 on bad input, now 400) | `packageController.js`, `destinationController.js` |
| Security headers (`helmet`); rate limit on registration (10 new accounts per IP per hour) | `server/app.js`, `server/middleware/rateLimiter.js`, `server/routes/authRoutes.js`, `server/package.json` |
| Home "travel notes": removed the invented reading time, labelled as destination tips | `client/src/pages/public/Home.jsx`, `client/src/data/content.js` |
| README: removed the claim that admins have a "demo-data reset" in API mode | `README.md` |

### Checks on the fixed code (executed in the build workspace, no database)

| # | Check | Result |
|---|---|---|
| 1 | `node --check` on every server file | PASS |
| 2 | Server lint (oxlint) | PASS (0 warnings, 0 errors) |
| 3 | Client lint (oxlint) | PASS (0 errors; 10 warnings, all pre-existing style warnings: `Date` in render, fast-refresh exports, one setState in effect) |
| 4 | Client production build (`vite build`) | PASS (main chunk 507 KB, warning only) |
| 5–19 | Health 200; helmet headers (nosniff, frame options, CSP, no `X-Powered-By`); CORS still allows the React origin; login with object/number password → 400; `maxPrice=abc` / `-5` → 400; `month=13` / `x` → 400; register validation 400 with rate-limit headers; payment without token → 401 | **15 / 15 PASS** |
| 20–23 | Token rule (no change → accepted; issued before change → rejected; issued after → accepted); `passwordChangedAt` never in JSON | **4 / 4 PASS** |

### Fixed code against MongoDB Atlas (local API on the project PC, `voyara_app`, QA account only)

Run in Chrome against http://localhost:5000 after `start-voyara.bat` installed `helmet` and nodemon loaded the fixed files.
Helmet headers confirmed on the running API (19 headers, no `X-Powered-By`).

| # | Check | Result |
|---|---|---|
| D1 | Register QA traveller; token works | PASS |
| D2 | Object as `currentPassword` → 401 (no crash) | PASS |
| D3 | Change password → 200 with a fresh token | PASS |
| D4 | **Old token rejected after the password change (401)** | PASS |
| D5 | Fresh token works; old password fails; new password logs in; new token works | PASS (4 checks) |
| D6 | Object as login password → 400 | PASS |
| D7 | Object as saved `itemId` → 404; normal save, persistence and unsave still work | PASS (4 checks) |
| D8 | Object as review `bookingId` → 404; object as payment `bookingId` → 404 | PASS (2 checks) |
| D9 | Unknown payment outcome → 400; missing booking → 404 | PASS (2 checks) |
| D10 | `month=13` → 400; `month=11` still filters; valid `maxPrice` still filters | PASS (3 checks) |
| | **Total** | **21 / 21 PASS** |

The same-booking payment race needs a published QA package, which needs the demo admin account — see "Pending".

### Live deployment (current commit `c1be322e`, before the fixes are pushed)

Website https://voyara-dun.vercel.app · API https://voyara-api-28ni.onrender.com/api. Tests ran in Chrome from the Vercel
origin (so CORS was exercised) using **new QA accounts only**; no existing user, booking or review was touched.

| # | Check | Result |
|---|---|---|
| L1 | API health | PASS |
| L2 | 14 destinations and 10 published packages read from Atlas | PASS |
| L3 | Pending package hidden (404); public settings | PASS |
| L4 | Register QA traveller and QA partner (201); register as admin rejected (400) | PASS |
| L5 | Wrong password 401; login 200; no token 401 | PASS |
| L6 | Traveller → admin 403; traveller → partner 403; partner → trips 403; partner → admin 403 | PASS |
| L7 | Create trip, add itinerary item with coordinates, add expense, read back (persisted) | PASS |
| L8 | Trip validation 400 | PASS |
| L9 | Partner creates draft package (201); draft hidden publicly (404) | PASS (first attempt sent an invalid one-tier refund policy and was correctly rejected 400) |
| L10 | Save / unsave destination; update profile; delete trip; unknown route 404 JSON | PASS |
| L11 | Website pages load live API data (Kyoto page, packages, dashboards); deep link opened directly | PASS |
| L12 | 18 pages × 2 widths (390 px phone, 768 px tablet), including 9 traveller dashboard pages and the 404 page: no horizontal overflow, no error panel | **36 / 36 PASS** |
| L13 | Response time from India: 0.75–1.15 s per API call (API in Oregon, DB in Mumbai) | Measured |

### Booking, payment and cancellation workflow on the fixed code (6 December 2026, 14:10)

Local API with the fixed code, MongoDB Atlas as `voyara_app`. Approved by the owner: demo admin sign-in (updates only its
`lastLoginAt`); everything else used new QA accounts, a separate QA package and QA bookings. Helmet confirmed on the running
API: all 11 expected headers present, no `X-Powered-By`.

| # | Check | Result |
|---|---|---|
| W1 | Demo admin signs in; 1 QA partner + 3 QA travellers registered | PASS (5) |
| W2 | QA partner creates package (draft), adds departure (3 seats), submits; admin publishes; package public | PASS (5) |
| W3 | Booking validation 400; more travellers than seats 409; partner cannot book 403 | PASS (3) |
| W4 | Booking created: `pending_payment`, server price ₹40,000 (body price ignored), `VYR-` reference; second active booking 409 | PASS (2) |
| W5 | Demo payment failure 402; another traveller cannot pay it 404 | PASS (2) |
| W6 | **Same booking paid three times at once → exactly one 200, two 409**; booking `requested`, MOCK payment, lock cleared | PASS (2) |
| W7 | **Seats reserved once** (2 booked, 1 left); paying again later 409 | PASS (2) |
| W8 | **Last seat, two travellers paying at once → one 200, one 409**; 3 of 3 booked, no overbooking | PASS (2) |
| W9 | Losing booking still unpaid with lock released; traveller cancels it | PASS (2) |
| W10 | Paid booking cannot be cancelled directly 409; partner sees both requests and was notified | PASS (3) |
| W11 | Partner confirms one booking; rejects the other → refunded 100%, seat released | PASS (3) |
| W12 | Traveller views booking (reference, partner, refund % 100); turns it into a trip with the day plan | PASS (2) |
| W13 | Review refused before the trip is completed (409) | PASS |
| W14 | Cancellation request (refund 100%) → partner declines → confirmed → new request → partner approves → cancelled, ₹40,000 refunded; all seats released | PASS (4) |
| W15 | Admin cannot move cancelled → confirmed (409); admin sees QA bookings; payment history shows refund; traveller notified | PASS (4) |
| W16 | Cleanup: QA trip deleted; QA package archived and no longer public | PASS (3) |
| | **Total** | **46 / 46 PASS** |

Existing data checked afterwards (read-only): 14 destinations, 10 published packages, 14 approved reviews, Santorini still
2 reviews at 4.5 — unchanged.

### Every database change made by the testing on 6 December (afternoon)

| Change | Records |
|---|---|
| Existing user updated | `admin@voyara.demo`: `lastLoginAt` only (approved) |
| New QA users | 4 workflow accounts (`qa.wf.*@example.com`), 2 live-test accounts, 2 screenshot accounts, 1 fix-test account — all `@example.com`, no deletion endpoint exists, so they remain |
| New QA package | "QA Workflow Package" — archived (not public). A "QA Live Package" draft from the live test — never submitted, not public |
| New QA bookings | 3 (`VYR-FKQN-YDHH` cancelled with refund, one rejected with refund, one unpaid cancelled) — all on the QA package |
| QA trips | Created and deleted again (workflow trip, screenshot trip, live-test trip) |
| Notifications | New records only: to QA users, and to each admin account ("New partner registered" ×3, "Package awaiting review" ×1) |
| Activity lines | New records for QA users and the demo admin ("Set QA package to published/archived") |
| Not changed | No existing booking, payment, review, package, destination or other user was modified, deleted or reset |

### Still open

| Item | Status | Why |
|---|---|---|
| New reviews and review moderation on QA data | BLOCKED | A review needs a completed booking; completion needs a departure date in the past, and departures cannot be created in the past. Moderating existing reviews would change existing data |
| Live site running the fixes | After the owner pushes | Render and Vercel redeploy from GitHub |

## Earlier summary (6 December 2026, morning)


PASS = checked and correct. FAIL = checked and wrong. BLOCKED = could not run because of the state of the test data (not a
defect). NOT VERIFIED = not checked, with the reason.

### Handover run — restricted database user `voyara_app` (Part 0 below)

| Area | Result |
|---|---|
| API connects as `voyara_app` with only `readWrite@voyara` (checked with `GET /api/admin/system`) | **PASS** |
| Database write / read / delete as `voyara_app` (insert-delete probe and trip create → read → delete) | **PASS** |
| Sign-in for all three roles (traveller, partner, admin) | **PASS** |
| End-to-end API checks (`server/tests/api.test.js`, run in the browser on the project PC) | **176 PASS · 0 FAIL · 14 BLOCKED** (190) |
| The 14 BLOCKED checks | One cause: the review chain needs a completed booking that has no review yet; the earlier test run used the only one. **Not an application defect.** The owner decided (6 December 2026) **not** to reset the database, to keep the existing reviews and data, so these 14 stay BLOCKED |
| Review moderation, partner replies and rating recalculation on existing reviews | **PASS** (6 checks, #132–137) |
| Last-seat race (two travellers pay for the last seat at the same moment) | **PASS**: one 200, one 409, no overbooking |
| API restart (nodemon restart) → reconnects as `voyara_app`, data still there, all three roles sign in | **PASS** |
| Postman collection (`docs/postman/`) loads with the Postman collection library; all 104 test scripts compile | **PASS** |
| Same 104 Postman requests and assertions replayed against the live API as `voyara_app` | **97 PASS · 0 FAIL · 7 BLOCKED** (same review cause) |
| Project files on the PC and the working copy contain no database user names, passwords, connection strings or JWT secrets | **PASS** (only the `USER:PASS@cluster0.xxxxx` placeholder in `server/README.md`) |
| `.env` files excluded by `.gitignore` (root and `client/`) | **PASS** |
| `npm run test:api` run by Node in a terminal | **NOT VERIFIED** — no terminal access for the tester; the same code ran in the browser |
| Database reset to unblock the 14 checks | **Not done, by the owner's decision** (keeps existing reviews and data) |
| Postman desktop app / Newman run | **NOT VERIFIED** |

### Earlier runs (old database user, before the switch)

| Area | Result |
|---|---|
| API end-to-end checks against **MongoDB Atlas** | **184 / 184 PASS** |
| Frontend in API mode — every traveller, partner, admin and public page (57 routes) | **PASS**: real data, 0 error panels, 0 console errors, 0 horizontal overflow |
| Click-through: checkout form → failed demo payment → successful demo payment → partner confirms | **PASS** |
| Click-through: create trip form → add itinerary item with place and coordinates → full page reload | **PASS**: item and totals still shown |
| Every frontend API call has a matching route (89 method + path pairs) | **PASS** (0 missing) |
| Seed data validated against the Mongoose schemas (104 documents) | **PASS** (0 errors) |
| Backend lint (oxlint) | 0 errors, 0 warnings |
| Client production build (`vite build`) | PASS |

## Part 0 — Handover verification with the restricted database user (6 December 2026)

### Set-up

- A new Atlas database user **`voyara_app`** with the single role **`readWrite` on `voyara`** was created and put into
  `server/.env` with `change-database-user.bat` (the password is typed by the owner and never printed).
  `npm run db:check` and `GET /api/admin/system` (admin only; shows the user name and roles, never the password) both
  report `voyara_app` / `readWrite@voyara`.
- The old database user with full Atlas administrator rights was deleted from Atlas **after** `voyara_app` had been verified.
  Every check below ran after that deletion, so the application works with least-privilege access only.
- API: `npm run dev` on the project PC (Windows 11 ARM64, Node 24.14.0), database `voyara` on Atlas. Requests sent from the
  website's origin `http://localhost:5173`, so CORS was exercised too.
- `npm run seed:reset` was **not** run, and will not be: the owner chose to keep the existing reviews, bookings and demo data.
  The 176 PASS / 0 FAIL result is accepted as sufficient, with the 14 checks below left as BLOCKED.

### Why 14 checks are BLOCKED (and why this is not a defect)

The review checks need the demo traveller to have a **completed booking without a review**. The seed creates exactly one; the
first test run reviewed it, so `GET /api/reviews/eligible` now (correctly) returns an empty list. A completed booking cannot be
created through the API on purpose: departures must be in the future, and "complete past trips" only completes bookings whose
departure date has passed. The test file detects this and reports those checks as BLOCKED instead of FAIL.
Only a full data reset (`npm run seed:reset`, which deletes all data) would make them runnable again; the owner decided against
it. The same rules passed in the earlier 184-check run on fresh data, and the review rules that do not need a new review were
re-tested now (#118, #132–137).

### Checks in this run that touched existing records (disclosed)

| # | What it did | Effect |
|---|---|---|
| 133 | The demo partner set the reply text "Thank you for travelling with us (QA reply)." on the first approved review of one of its packages | That review's partner reply was replaced. **Which review it was is still to be checked** (it may be the review the earlier test run created) |
| 135–136 | Admin hid one existing review, then approved it again | Status, rating and review count back to what they were (checked in the test) |
| 144, 146 | Marked one of the partner's notifications read, then unread | Back to unread |
| 168–169 | Verified the partner Monsoon, then removed the verification | Back to unverified |
| 181 | Ran "complete past trips" | Any **confirmed** booking whose dates had already passed became **completed** (the same thing the admin button does). The number was not recorded |

**Since this run the test file has been changed** so it never modifies existing reviews or bookings: #133, #135, #136 and #181
are now reported as BLOCKED ("would change existing data"), and a harmless check was added ("complete-past is admin-only",
traveller → 403). A future `npm run test:api` on the current data should therefore give 173 PASS, 18 BLOCKED, 191 checks.
That has **not been run** (not needed now). The Postman collection only changes records it creates itself.

### Defect found during this run

| Problem | Type | Fix | Retested |
|---|---|---|---|
| Check #186 "contact validation" sent the name `QA` and expected a name error, but the rule is "at least 2 characters", so `QA` is valid | **Test mistake** (the API was right) | Test now sends `Q` | PASS |

No application defects were found.

### API restart

Saving a server file makes nodemon stop and start the API process. Before: uptime 529 s. After: uptime 14 s, still connected
as `voyara_app` / `readWrite@voyara`; a trip was created (201), read back (200) and deleted (200); traveller, partner and admin
signed in. **PASS.** (Closing and reopening the API window was not repeated for this run.)

### Postman collection

`docs/postman/VOYARA.postman_collection.json` (Postman v2.1, 104 requests in 12 folders, each request with tests) and
`VOYARA-local.postman_environment.json` (only `baseUrl`). Tokens and ids are saved by the tests while the collection runs.
Loaded with the `postman-collection` library: schema valid, 104 test scripts compile. The requests and assertions were also
replayed from the browser against the live API as `voyara_app`: 97 PASS, 0 FAIL, 7 BLOCKED (folder **08 Reviews**, same cause
as above). Running it in the Postman app or with Newman is **NOT VERIFIED**.

### Secrets check

Searched every text file of the project on the PC (root, `server/` without `node_modules` and `.env`, `docs/`, `client/` config
files) and the full working copy for database user names, `mongodb://` / `mongodb+srv://` strings containing a user and password,
cluster host names and JWT secrets: **none found** apart from the placeholder in `server/README.md`. `server/.env` exists only on
the PC and is ignored by Git (`.env` and `.env.*`, except `.env.example`). The demo password for the seeded accounts and the QA
test password used by the tests are published demo values, not secrets.

### Every check (run as `voyara_app`)

#### Public catalogue, authentication and role enforcement (33 checks: 33 PASS, 0 FAIL)

| # | Check | Result |
|---|---|---|
| 1 | health ok | PASS |
| 2 | public destinations list (14 active) | PASS |
| 3 | destination has computed startingPrice/packageCount/rating | PASS |
| 4 | destination filter+sort | PASS |
| 5 | suggest | PASS |
| 6 | destination detail | PASS |
| 7 | unknown destination 404 | PASS |
| 8 | public packages = 10 published only | PASS |
| 9 | package shape: partner{name,verified}, destination{slug,name}, departures[].id/seatsLeft, rating | PASS |
| 10 | departure dates are YYYY-MM-DD | PASS |
| 11 | package filter by destination slug | PASS |
| 12 | package duration/maxPrice filters | PASS |
| 13 | package detail by slug | PASS |
| 14 | pending_review package hidden from public (404) | PASS |
| 15 | package reviews approved, with authorName | PASS |
| 16 | public settings | PASS |
| 17 | register weak password → 400 errors.password | PASS |
| 18 | register as admin rejected (400 errors.role) | PASS |
| 19 | register traveller → 201 token+user, email lowercased, no password | PASS |
| 20 | duplicate email → 409 | PASS |
| 21 | wrong password → 401 generic message | PASS |
| 22 | unknown email → same 401 | PASS |
| 23 | suspended user login → 403 | PASS |
| 24 | demo logins (traveller, partner, admin) return JWTs | PASS |
| 25 | GET /auth/me | PASS |
| 26 | invalid token → 401 | PASS |
| 27 | no token → 401 | PASS |
| 28 | traveller → admin route 403 | PASS |
| 29 | partner → admin route 403 | PASS |
| 30 | partner → traveller trips 403 | PASS |
| 31 | traveller → partner route 403 | PASS |
| 32 | traveller cannot create destination (403) | PASS |
| 33 | unknown route → 404 JSON | PASS |

#### Trips, itinerary and expenses (25 checks: 25 PASS, 0 FAIL)

| # | Check | Result |
|---|---|---|
| 34 | trip validation → 400 with field keys | PASS |
| 35 | create trip → 201 with destination slug + destinationInfo + days=3 | PASS |
| 36 | list trips includes new trip (array, sorted by startDate) | PASS |
| 37 | another traveller cannot open the trip (404) | PASS |
| 38 | another traveller cannot edit the trip (404) | PASS |
| 39 | item day outside trip → 400 errors.day | PASS |
| 40 | bad time → 400 errors.startTime | PASS |
| 41 | add 3 items → orders 0,1,2 and location numbers | PASS |
| 42 | reorder day 1 | PASS |
| 43 | reorder with wrong ids → 400 | PASS |
| 44 | trip detail items in new order + itemCount/plannedCost | PASS |
| 45 | move item to day 2 (order 0 there) | PASS |
| 46 | day 1 renumbered 0,1 after move | PASS |
| 47 | shrinking dates with items on removed days → 400 | PASS |
| 48 | extend trip (partial PATCH) → days=5 | PASS |
| 49 | expense validation 400 | PASS |
| 50 | add expenses | PASS |
| 51 | expense summary budget/spent/remaining/byCategory(6) | PASS |
| 52 | edit expense (partial) | PASS |
| 53 | other traveller cannot delete expense (404) | PASS |
| 54 | trip spent updates | PASS |
| 55 | delete item | PASS |
| 56 | delete trip | PASS |
| 57 | deleted trip → items 404 | PASS |
| 58 | malformed id → 404 not 500 | PASS |

#### Partner packages, bookings, seat limits and demo payment (58 checks: 58 PASS, 0 FAIL)

| # | Check | Result |
|---|---|---|
| 59 | package validation → 400 keys (title, destinationSlug, itinerary_0_title, cancellationTiers…) | PASS |
| 60 | create package → draft, partner from token (ignores body partner/status/rating), policy text | PASS |
| 61 | submit without departure → 409 | PASS |
| 62 | departure validation (past date, seats>group) 400 | PASS |
| 63 | add departure (3 seats) returns id | PASS |
| 64 | duplicate departure date 400 | PASS |
| 65 | other partner cannot edit package (404) | PASS |
| 66 | other partner cannot view package (404) | PASS |
| 67 | submit → pending_review | PASS |
| 68 | pending package not public | PASS |
| 69 | reject needs 10-char note (400) | PASS |
| 70 | admin publishes | PASS |
| 71 | published package visible publicly | PASS |
| 72 | partner list has openDepartures/pendingRequests | PASS |
| 73 | booking validation 400 (acceptPolicy, traveller_0_name/age, email, phone, travellerDetails) | PASS |
| 74 | more travellers than group size → 400 | PASS |
| 75 | more travellers than seats left (3) → 409 | PASS |
| 76 | partner cannot book (403) | PASS |
| 77 | create booking → pending_payment, server price (ignores body price), reference format | PASS |
| 78 | same idempotencyKey → 409 | PASS |
| 79 | second active booking same departure → 409 with existingId | PASS |
| 80 | other traveller cannot open booking (404) | PASS |
| 81 | unpaid booking hidden from partner list | PASS |
| 82 | mock payment failure → 402, still pending | PASS |
| 83 | cannot pay someone else's booking (404) | PASS |
| 84 | mock payment success → requested, payment MOCK paid | PASS |
| 85 | paying twice → 409 | PASS |
| 86 | seats reserved: seatsLeft 1 | PASS |
| 87 | two 1-seat bookings created (unpaid hold no seats) | PASS |
| 88 | RACE: simultaneous payments for the last seat → exactly one 200 and one 409 | PASS |
| 89 | no overbooking: seatsBooked 3 of 3 | PASS |
| 90 | cancel unpaid booking | PASS |
| 91 | cannot directly cancel a paid booking (409) | PASS |
| 92 | partner sees requested bookings, search by package title | PASS |
| 93 | other partner cannot confirm (404) | PASS |
| 94 | partner confirms | PASS |
| 95 | reject needs note (400) | PASS |
| 96 | partner rejects → refunded 100% | PASS |
| 97 | reject released 1 seat | PASS |
| 98 | booking detail: packageInfo, partnerInfo, daysUntilDeparture, refundPercentNow=100, tripId null, seatsLeftOnDeparture | PASS |
| 99 | owning partner can open booking | PASS |
| 100 | other partner cannot open booking (404) | PASS |
| 101 | trip from booking: dates, itinerary items, expense | PASS |
| 102 | trip from booking again → same trip | PASS |
| 103 | cancel request needs 10-char reason | PASS |
| 104 | cancel request → cancellation_requested, refundPercent 100 | PASS |
| 105 | partner declines → confirmed | PASS |
| 106 | partner approves → cancelled, refund 100% | PASS |
| 107 | approved cancellation released seats → 0 booked | PASS |
| 108 | admin cannot move cancelled → confirmed (409) | PASS |
| 109 | my active bookings list | PASS |
| 110 | payment history: paid/refunded only, newest first | PASS |
| 111 | admin enables maintenance | PASS |
| 112 | maintenance → POST /bookings 503 | PASS |
| 113 | maintenance off | PASS |
| 114 | departure seats validation | PASS |
| 115 | close departure | PASS |
| 116 | closed departure → 400 departureId | PASS |

#### Reviews, saved items, notifications, profile and admin (74 checks: 60 PASS, 14 BLOCKED, 0 FAIL)

| # | Check | Result |
|---|---|---|
| 117 | eligible reviews: completed booking without review | **BLOCKED** — fresh demo data needed |
| 118 | review non-completed booking → 409 | PASS |
| 119 | review validation 400 (rating, comment) | **BLOCKED** — fresh demo data needed |
| 120 | review someone else's booking → 404 | **BLOCKED** — fresh demo data needed |
| 121 | create review → pending | **BLOCKED** — fresh demo data needed |
| 122 | duplicate review → 409 | **BLOCKED** — fresh demo data needed |
| 123 | edit own pending review | **BLOCKED** — fresh demo data needed |
| 124 | my reviews with packageTitle/packageSlug | **BLOCKED** — fresh demo data needed |
| 125 | admin moderation queue | **BLOCKED** — fresh demo data needed |
| 126 | admin approves review | **BLOCKED** — fresh demo data needed |
| 127 | package reviewCount +1 and rating recalculated | **BLOCKED** — fresh demo data needed |
| 128 | cannot edit approved review (409) | **BLOCKED** — fresh demo data needed |
| 129 | partner who does not own the package cannot reply (404) | **BLOCKED** — fresh demo data needed |
| 130 | owning partner replies | **BLOCKED** — fresh demo data needed |
| 131 | partner reviews filter unanswered | **BLOCKED** — fresh demo data needed |
| 132 | partner sees approved reviews on own packages | PASS |
| 133 | partner replies to a review on own package | PASS |
| 134 | other partner cannot reply (404) | PASS |
| 135 | admin hides review → package reviewCount −1 | PASS |
| 136 | admin re-approves review → rating and count restored | PASS |
| 137 | invalid moderation status → 400 | PASS |
| 138 | save destination → saved true | PASS |
| 139 | GET /saved shape {destinations,packages,ids} | PASS |
| 140 | toggle again → saved false | PASS |
| 141 | bad itemType → 400 | PASS |
| 142 | seeded saved items for Aarav (2 destinations, 1 package) | PASS |
| 143 | recommendations: ≤3, match interests, exclude saved | PASS |
| 144 | partner notifications include new booking request + unreadCount | PASS |
| 145 | mark read | PASS |
| 146 | mark unread | PASS |
| 147 | cannot mark someone else's notification (404) | PASS |
| 148 | read-all → unreadCount 0 | PASS |
| 149 | profile validation 400 (name, phone) | PASS |
| 150 | profile update ignores role/email, filters interests | PASS |
| 151 | partner website validation | PASS |
| 152 | saved traveller validation | PASS |
| 153 | add saved traveller | PASS |
| 154 | duplicate saved traveller name → 409 | PASS |
| 155 | edit saved traveller | PASS |
| 156 | delete saved traveller | PASS |
| 157 | change password wrong current → 401 errors.currentPassword | PASS |
| 158 | change password | PASS |
| 159 | login with new password works | PASS |
| 160 | forgot-password: same message for unknown/known email, no link in response | PASS |
| 161 | reset with bad token → 400 | PASS |
| 162 | activity history | PASS |
| 163 | admin users list with bookingCount/packageCount | PASS |
| 164 | admin cannot suspend self (400) | PASS |
| 165 | admin suspends user | PASS |
| 166 | suspended user's existing token now blocked (403) | PASS |
| 167 | admin reactivates user | PASS |
| 168 | verify partner | PASS |
| 169 | unverify partner (restore) | PASS |
| 170 | destination validation (name, categories, lat, lng) | PASS |
| 171 | admin creates destination | PASS |
| 172 | duplicate destination name → 400 errors.name | PASS |
| 173 | deactivate destination (partial PATCH) | PASS |
| 174 | inactive destination hidden publicly | PASS |
| 175 | admin sees inactive destinations | PASS |
| 176 | admin get destination by id | PASS |
| 177 | delete unused destination | PASS |
| 178 | delete destination in use → 409 | PASS |
| 179 | admin bookings list | PASS |
| 180 | admin booking search | PASS |
| 181 | complete-past runs | PASS |
| 182 | admin stats shape | PASS |
| 183 | partner stats shape | PASS |
| 184 | admin package queue (Venice pending) | PASS |
| 185 | feature published package | PASS |
| 186 | contact validation | PASS |
| 187 | contact message stored | PASS |
| 188 | newsletter subscribe (idempotent) | PASS |
| 189 | cleanup: archive QA package | PASS |
| 190 | cleanup: delete QA trip | PASS |

## Part A — Full-stack tests

### How they were run

- **API:** `server/` running with `npm run dev` on the project's Windows 11 (ARM64) PC, Node 24.14.0, connected to the MongoDB Atlas
  free cluster (AWS Mumbai), database `voyara`, freshly seeded with `npm run seed`.
- **API checks:** HTTP requests from the browser on the same PC (origin `http://localhost:5173`, so CORS was exercised too) to
  `http://localhost:5000/api`, with the seeded demo accounts plus newly registered QA accounts. The same checks are saved as
  **`server/tests/api.test.js`** to re-run with `npm run test:api` (see the file header). _In Part 0 that same file was run in
  the browser; running it with Node in a terminal is still NOT VERIFIED._
- **Click-throughs:** as the demo traveller Daniel, the checkout form was filled and submitted, a failed and then a successful demo
  payment were simulated, and as the partner Tidewater Escapes the request was confirmed from the booking page (custom confirm
  dialog). A trip was created from the trip form and an itinerary item added from the item dialog; both were still there after a
  full page reload.
- **UI checks:** the React app (`npm run dev`, `VITE_USE_MOCK` unset → API mode) signed in as each role; every dashboard route was
  opened and inspected for error panels ("could not be loaded", "Cannot reach the server", "not found"), console errors,
  uncaught promise rejections and horizontal overflow.
- **Persistence:** everything created through the API was read back in later requests. The API and website were stopped and
  started again between test parts: the demo accounts and seeded data were still in Atlas afterwards (the seed step reported the
  database already had data), and after full page reloads the traveller dashboard showed the booking created by the tests.

### Bugs found while testing on the real database, and fixed

| Problem | Fix | Retested |
|---|---|---|
| `querySrv ECONNREFUSED` — the home router refused the DNS SRV lookup Atlas `mongodb+srv://` addresses need, so the server and seed could not connect | `config/db.js` retries once with public DNS (1.1.1.1, 8.8.8.8) when an SRV/DNS lookup fails | PASS — seed loaded, API connected |
| Closing the start windows stopped the API in the middle of testing | `start-voyara.bat` now says clearly which windows must stay open | — (usage) |


### Public catalogue, authentication and role enforcement (33 checks — all PASS)

| # | Check | Result |
|---|---|---|
| 1 | health ok | PASS |
| 2 | public destinations list (14 active) | PASS |
| 3 | destination has computed startingPrice/packageCount/rating | PASS |
| 4 | destination filter+sort | PASS |
| 5 | suggest | PASS |
| 6 | destination detail | PASS |
| 7 | unknown destination 404 | PASS |
| 8 | public packages = 10 published only | PASS |
| 9 | package shape: partner{name,verified}, destination{slug,name}, departures[].id/seatsLeft, rating | PASS |
| 10 | departure dates are YYYY-MM-DD | PASS |
| 11 | package filter by destination slug | PASS |
| 12 | package duration/maxPrice filters | PASS |
| 13 | package detail by slug | PASS |
| 14 | pending_review package hidden from public (404) | PASS |
| 15 | package reviews approved, with authorName | PASS |
| 16 | public settings | PASS |
| 17 | register weak password → 400 errors.password | PASS |
| 18 | register as admin rejected (400 errors.role) | PASS |
| 19 | register traveller → 201 token+user, email lowercased, no password | PASS |
| 20 | duplicate email → 409 | PASS |
| 21 | wrong password → 401 generic message | PASS |
| 22 | unknown email → same 401 | PASS |
| 23 | suspended user login → 403 | PASS |
| 24 | demo logins (traveller, partner, admin) return JWTs | PASS |
| 25 | GET /auth/me | PASS |
| 26 | invalid token → 401 | PASS |
| 27 | no token → 401 | PASS |
| 28 | traveller → admin route 403 | PASS |
| 29 | partner → admin route 403 | PASS |
| 30 | partner → traveller trips 403 | PASS |
| 31 | traveller → partner route 403 | PASS |
| 32 | traveller cannot create destination (403) | PASS |
| 33 | unknown route → 404 JSON | PASS |

### Trips, itinerary and expenses (25 checks — all PASS)

| # | Check | Result |
|---|---|---|
| 1 | trip validation → 400 with field keys | PASS |
| 2 | create trip → 201 with destination slug + destinationInfo + days=3 | PASS |
| 3 | list trips includes new trip (array, sorted by startDate) | PASS |
| 4 | another traveller cannot open the trip (404) | PASS |
| 5 | another traveller cannot edit the trip (404) | PASS |
| 6 | item day outside trip → 400 errors.day | PASS |
| 7 | bad time → 400 errors.startTime | PASS |
| 8 | add 3 items → orders 0,1,2 and location numbers | PASS |
| 9 | reorder day 1 | PASS |
| 10 | reorder with wrong ids → 400 | PASS |
| 11 | trip detail items in new order + itemCount/plannedCost | PASS |
| 12 | move item to day 2 (order 0 there) | PASS |
| 13 | day 1 renumbered 0,1 after move | PASS |
| 14 | shrinking dates with items on removed days → 400 | PASS |
| 15 | extend trip (partial PATCH) → days=5 | PASS |
| 16 | expense validation 400 | PASS |
| 17 | add expenses | PASS |
| 18 | expense summary budget/spent/remaining/byCategory(6) | PASS |
| 19 | edit expense (partial) | PASS |
| 20 | other traveller cannot delete expense (404) | PASS |
| 21 | trip spent updates | PASS |
| 22 | delete item | PASS |
| 23 | delete trip | PASS |
| 24 | deleted trip → items 404 | PASS |
| 25 | malformed id → 404 not 500 | PASS |

### Partner packages, bookings, seat limits and demo payment (58 checks — all PASS)

| # | Check | Result |
|---|---|---|
| 1 | package validation → 400 keys (title, destinationSlug, itinerary_0_title, cancellationTiers…) | PASS |
| 2 | create package → draft, partner from token (ignores body partner/status/rating), policy text | PASS |
| 3 | submit without departure → 409 | PASS |
| 4 | departure validation (past date, seats>group) 400 | PASS |
| 5 | add departure (3 seats) returns id | PASS |
| 6 | duplicate departure date 400 | PASS |
| 7 | other partner cannot edit package (404) | PASS |
| 8 | other partner cannot view package (404) | PASS |
| 9 | submit → pending_review | PASS |
| 10 | pending package not public | PASS |
| 11 | reject needs 10-char note (400) | PASS |
| 12 | admin publishes | PASS |
| 13 | published package visible publicly | PASS |
| 14 | partner list has openDepartures/pendingRequests | PASS |
| 15 | booking validation 400 (acceptPolicy, traveller_0_name/age, email, phone, travellerDetails) | PASS |
| 16 | more travellers than group size → 400 | PASS |
| 17 | more travellers than seats left (3) → 409 | PASS |
| 18 | partner cannot book (403) | PASS |
| 19 | create booking → pending_payment, server price (ignores body price), reference format | PASS |
| 20 | same idempotencyKey → 409 | PASS |
| 21 | second active booking same departure → 409 with existingId | PASS |
| 22 | other traveller cannot open booking (404) | PASS |
| 23 | unpaid booking hidden from partner list | PASS |
| 24 | mock payment failure → 402, still pending | PASS |
| 25 | cannot pay someone else's booking (404) | PASS |
| 26 | mock payment success → requested, payment MOCK paid | PASS |
| 27 | paying twice → 409 | PASS |
| 28 | seats reserved: seatsLeft 1 | PASS |
| 29 | two 1-seat bookings created (unpaid hold no seats) | PASS |
| 30 | RACE: simultaneous payments for the last seat → exactly one 200 and one 409 | PASS |
| 31 | no overbooking: seatsBooked 3 of 3 | PASS |
| 32 | cancel unpaid booking | PASS |
| 33 | cannot directly cancel a paid booking (409) | PASS |
| 34 | partner sees requested bookings, search by package title | PASS |
| 35 | other partner cannot confirm (404) | PASS |
| 36 | partner confirms | PASS |
| 37 | reject needs note (400) | PASS |
| 38 | partner rejects → refunded 100% | PASS |
| 39 | reject released 1 seat | PASS |
| 40 | booking detail: packageInfo, partnerInfo, daysUntilDeparture, refundPercentNow=100, tripId null, seatsLeftOnDeparture | PASS |
| 41 | owning partner can open booking | PASS |
| 42 | other partner cannot open booking (404) | PASS |
| 43 | trip from booking: dates, itinerary items, expense | PASS |
| 44 | trip from booking again → same trip | PASS |
| 45 | cancel request needs 10-char reason | PASS |
| 46 | cancel request → cancellation_requested, refundPercent 100 | PASS |
| 47 | partner declines → confirmed | PASS |
| 48 | partner approves → cancelled, refund 100% | PASS |
| 49 | approved cancellation released seats → 0 booked | PASS |
| 50 | admin cannot move cancelled → confirmed (409) | PASS |
| 51 | my active bookings list | PASS |
| 52 | payment history: paid/refunded only, newest first | PASS |
| 53 | admin enables maintenance | PASS |
| 54 | maintenance → POST /bookings 503 | PASS |
| 55 | maintenance off | PASS |
| 56 | departure seats validation | PASS |
| 57 | close departure | PASS |
| 58 | closed departure → 400 departureId | PASS |

### Reviews, saved items, notifications, profile and admin (68 checks — all PASS)

| # | Check | Result |
|---|---|---|
| 1 | eligible reviews: completed booking without review | PASS |
| 2 | review validation 400 (rating, comment) | PASS |
| 3 | review someone else's booking → 404 | PASS |
| 4 | review non-completed booking → 409 | PASS |
| 5 | create review → pending | PASS |
| 6 | duplicate review → 409 | PASS |
| 7 | edit own pending review | PASS |
| 8 | my reviews with packageTitle/packageSlug | PASS |
| 9 | admin moderation queue | PASS |
| 10 | admin approves review | PASS |
| 11 | package reviewCount +1 and rating recalculated | PASS |
| 12 | cannot edit approved review (409) | PASS |
| 13 | partner who does not own the package cannot reply (404) | PASS |
| 14 | owning partner replies | PASS |
| 15 | partner reviews filter unanswered | PASS |
| 16 | save destination → saved true | PASS |
| 17 | GET /saved shape {destinations,packages,ids} | PASS |
| 18 | toggle again → saved false | PASS |
| 19 | bad itemType → 400 | PASS |
| 20 | seeded saved items for Aarav (2 destinations, 1 package) | PASS |
| 21 | recommendations: ≤3, match interests, exclude saved | PASS |
| 22 | partner notifications include new booking request + unreadCount | PASS |
| 23 | mark read | PASS |
| 24 | mark unread | PASS |
| 25 | cannot mark someone else's notification (404) | PASS |
| 26 | read-all → unreadCount 0 | PASS |
| 27 | profile validation 400 (name, phone) | PASS |
| 28 | profile update ignores role/email, filters interests | PASS |
| 29 | partner website validation | PASS |
| 30 | saved traveller validation | PASS |
| 31 | add saved traveller | PASS |
| 32 | duplicate saved traveller name → 409 | PASS |
| 33 | edit saved traveller | PASS |
| 34 | delete saved traveller | PASS |
| 35 | change password wrong current → 401 errors.currentPassword | PASS |
| 36 | change password | PASS |
| 37 | login with new password works | PASS |
| 38 | forgot-password: same message for unknown/known email, no link in response | PASS |
| 39 | reset with bad token → 400 | PASS |
| 40 | activity history | PASS |
| 41 | admin users list with bookingCount/packageCount | PASS |
| 42 | admin cannot suspend self (400) | PASS |
| 43 | admin suspends user | PASS |
| 44 | suspended user's existing token now blocked (403) | PASS |
| 45 | admin reactivates user | PASS |
| 46 | verify partner | PASS |
| 47 | unverify partner (restore) | PASS |
| 48 | destination validation (name, categories, lat, lng) | PASS |
| 49 | admin creates destination | PASS |
| 50 | duplicate destination name → 400 errors.name | PASS |
| 51 | deactivate destination (partial PATCH) | PASS |
| 52 | inactive destination hidden publicly | PASS |
| 53 | admin sees inactive destinations | PASS |
| 54 | admin get destination by id | PASS |
| 55 | delete unused destination | PASS |
| 56 | delete destination in use → 409 | PASS |
| 57 | admin bookings list | PASS |
| 58 | admin booking search | PASS |
| 59 | complete-past runs | PASS |
| 60 | admin stats shape | PASS |
| 61 | partner stats shape | PASS |
| 62 | admin package queue (Venice pending) | PASS |
| 63 | feature published package | PASS |
| 64 | contact validation | PASS |
| 65 | contact message stored | PASS |
| 66 | newsletter subscribe (idempotent) | PASS |
| 67 | cleanup: archive QA package | PASS |
| 68 | cleanup: delete QA trip | PASS |

### Not verified (and why)

| Item | Reason |
|---|---|
| Real email delivery (password reset, notifications) | No email service is configured. The reset link is printed in the API terminal in development; the flow was tested with an invalid token (400) and identical responses for known/unknown emails |
| Rate limiter lockout after 10 failed sign-ins | Deliberately not triggered, to avoid locking the test session out for 15 minutes |
| Deployment to Render/Vercel | Not deployed |
| Browsers other than Chrome; screen readers | Not tested |
| Postman collection | Produced later — see Part 0 |

## Part B — Frontend tests in browser-only preview mode (before the API existed)

_Run earlier on 6 December 2026 in a Linux test environment (Node 22, headless Chrome via Playwright) against the production
build in preview mode (`VITE_USE_MOCK=true` behaviour). Kept for the record; Part A supersedes it for real data._

### B1. Role journeys (one browser, all roles share the demo store)

Order: access control → traveller registers → saves and plans a trip → itinerary CRUD → map → expenses → PDF → booking with demo payment → partner confirms/rejects/handles cancellation → partner creates and submits a package → admin publishes/rejects, adds a destination, suspends a user, completes trips, toggles maintenance → public site reflects changes → traveller reviews and cancels → admin approves review → review appears publicly.

| # | Check | Result |
|---|---|---|
| 1 | Logged-out user is sent to sign in from a dashboard URL | ✅ PASS |
| 2 | Register: empty form shows field errors | ✅ PASS |
| 3 | Register: duplicate email rejected | ✅ PASS |
| 4 | Register: new traveller lands on traveller dashboard | ✅ PASS |
| 5 | New traveller sees empty-state for trips | ✅ PASS |
| 6 | Traveller blocked from admin area | ✅ PASS |
| 7 | Save destination toast | ✅ PASS |
| 8 | Trip form prefilled with destination | ✅ PASS |
| 9 | Trip title suggested from destination | ✅ PASS |
| 10 | Trip: end before start rejected | ✅ PASS |
| 11 | Trip: negative budget rejected | ✅ PASS |
| 12 | Trip created and opened | ✅ PASS |
| 13 | Trip has 3 day sections | ✅ PASS |
| 14 | Itinerary: empty title rejected | ✅ PASS |
| 15 | Itinerary: invalid latitude rejected | ✅ PASS |
| 16 | Itinerary: item added | ✅ PASS |
| 17 | Itinerary: two items in order | ✅ PASS |
| 18 | Itinerary: reorder moves item up | ✅ PASS |
| 19 | Itinerary: edit moves item to day 2 | ✅ PASS |
| 20 | Itinerary: delete asks for confirmation | ✅ PASS |
| 21 | Itinerary: item deleted | ✅ PASS |
| 22 | Persistence: itinerary survives reload | ✅ PASS |
| 23 | Map: renders with 1 marker | ✅ PASS |
| 24 | Expense: validation | ✅ PASS |
| 25 | Expense: added | ✅ PASS |
| 26 | Expense: totals update | ✅ PASS |
| 27 | Expense: edited | ✅ PASS |
| 28 | Expense: deleted | ✅ PASS |
| 29 | Itinerary PDF downloads a real PDF | ✅ PASS |
| 30 | Trip edit: shrink to 1 day allowed when later days are empty | ✅ PASS |
| 31 | Request booking opens checkout with chosen departure | ✅ PASS |
| 32 | Checkout: missing name rejected | ✅ PASS |
| 33 | Checkout: invalid age rejected | ✅ PASS |
| 34 | Checkout: policy must be accepted | ✅ PASS |
| 35 | Checkout creates booking and opens demo payment | ✅ PASS |
| 36 | Demo payment failure handled | ✅ PASS |
| 37 | Demo payment success → confirmation | ✅ PASS |
| 38 | Booking shows status Awaiting partner | ✅ PASS |
| 39 | Booking reference format VYR-XXXX-XXXX | ✅ PASS |
| 40 | Receipt PDF downloads | ✅ PASS |
| 41 | Duplicate booking for same departure blocked | ✅ PASS |
| 42 | Seats left reduced after paid booking | ✅ PASS |
| 43 | Partner sees new request on overview | ✅ PASS |
| 44 | Partner confirms booking | ✅ PASS |
| 45 | Status now Confirmed | ✅ PASS |
| 46 | Reject requires a reason | ✅ PASS |
| 47 | Partner rejects booking | ✅ PASS |
| 48 | Partner approves cancellation | ✅ PASS |
| 49 | Package form: validation errors | ✅ PASS |
| 50 | Package draft created → availability | ✅ PASS |
| 51 | Departure: past date and too many seats rejected | ✅ PASS |
| 52 | Departure added | ✅ PASS |
| 53 | Package submitted for review | ✅ PASS |
| 54 | Admin overview shows review queue | ✅ PASS |
| 55 | Admin publishes package | ✅ PASS |
| 56 | Reject package needs a note | ✅ PASS |
| 57 | Admin sends package back | ✅ PASS |
| 58 | Destination form validation | ✅ PASS |
| 59 | Duplicate destination name rejected | ✅ PASS |
| 60 | Admin adds destination | ✅ PASS |
| 61 | Admin suspends user | ✅ PASS |
| 62 | Complete past trips runs | ✅ PASS |
| 63 | Admin cannot complete a future trip | ✅ PASS |
| 64 | Maintenance banner shown on public site | ✅ PASS |
| 65 | New destination visible publicly | ✅ PASS |
| 66 | Published partner package visible publicly | ✅ PASS |
| 67 | Suspended user cannot sign in | ✅ PASS |
| 68 | Review: rating and text required | ✅ PASS |
| 69 | Review submitted as pending | ✅ PASS |
| 70 | Cancellation request sent | ✅ PASS |
| 71 | Unpaid booking cancelled | ✅ PASS |
| 72 | Traveller notified of partner confirmation | ✅ PASS |
| 73 | Mark all notifications read | ✅ PASS |
| 74 | Admin approves review | ✅ PASS |
| 75 | Approved review appears on package page | ✅ PASS |
| 76 | No uncaught page errors or console errors | ✅ PASS |

### B2. Public website regression (Phase 1 pages after the dashboard work)

| # | Check | Result |
|---|---|---|
| 1 | search suggestions filter to Kyoto | ✅ PASS |
| 2 | keyboard select navigates to Kyoto | ✅ PASS |
| 3 | search india + July shows Ladakh only | ✅ PASS |
| 4 | beaches filter -> 4 cards | ✅ PASS |
| 5 | clear filters resets url | ✅ PASS |
| 6 | page 2 shows remaining 5 | ✅ PASS |
| 7 | empty state shown | ✅ PASS |
| 8 | logged-out save asks to sign in | ✅ PASS |
| 9 | packages under 60k -> 2 | ✅ PASS |
| 10 | travellers clamped to seats left (1) | ✅ PASS |
| 11 | total recalculates (1 x 1,98,000) | ✅ PASS |
| 12 | full departure disabled | ✅ PASS |
| 13 | logged-out booking redirects to login | ✅ PASS |
| 14 | login empty validation | ✅ PASS |
| 15 | wrong password error | ✅ PASS |
| 16 | demo login redirects back | ✅ PASS |
| 17 | navbar shows user | ✅ PASS |
| 18 | signed-in traveller goes to checkout | ✅ PASS |
| 19 | logout clears user | ✅ PASS |
| 20 | role=partner preselected | ✅ PASS |
| 21 | weak password rejected | ✅ PASS |
| 22 | mismatch rejected | ✅ PASS |
| 23 | register signs in | ✅ PASS |
| 24 | duplicate email rejected | ✅ PASS |
| 25 | open redirect blocked | ✅ PASS |
| 26 | forgot password confirmation | ✅ PASS |
| 27 | contact validation | ✅ PASS |
| 28 | contact sent | ✅ PASS |
| 29 | newsletter invalid email | ✅ PASS |
| 30 | newsletter subscribed toast | ✅ PASS |
| 31 | unknown package -> 404 | ✅ PASS |
| 32 | unknown destination -> 404 | ✅ PASS |
| 33 | mobile nav navigates and closes | ✅ PASS |
| 34 | mobile filters hidden by default | ✅ PASS |
| 35 | mobile filters toggle open | ✅ PASS |
| 36 | no console/page errors | ✅ PASS |

### B3. Password reset and booking → trip

| # | Check | Result |
|---|---|---|
| 1 | preview reset link shown | ✅ PASS |
| 2 | weak password rejected | ✅ PASS |
| 3 | reset → login | ✅ PASS |
| 4 | sign in with new password | ✅ PASS |
| 5 | invalid token rejected | ✅ PASS |
| 6 | trip from booking with 6 days, items: 6 | ✅ PASS |
| 7 | booking links to its trip | ✅ PASS |
| 8 | seeded booking links to Santorini trip | ✅ PASS |

### B4. Every dashboard route, every role, four widths

Routes: `/traveller`, `/traveller/trips`, `/traveller/trips/new`, `/traveller/trips/t-kyoto`, `/traveller/trips/t-kyoto/edit`, `/traveller/saved`, `/traveller/bookings`, `/traveller/budget`, `/traveller/reviews`, `/traveller/payments`, `/traveller/notifications`, `/traveller/settings`, `/traveller/checkout/swiss-alpine-rail`, `/traveller/bookings/b-115`, `/traveller/bookings/b-117/pay`, `/partner`, `/partner/packages`, `/partner/packages/new`, `/partner/packages/k01/edit`, `/partner/availability`, `/partner/bookings`, `/partner/reviews`, `/partner/analytics`, `/partner/notifications`, `/partner/settings`, `/partner/bookings/b-116`, `/admin`, `/admin/users`, `/admin/destinations`, `/admin/destinations/new`, `/admin/destinations/d01/edit`, `/admin/packages`, `/admin/bookings`, `/admin/reviews`, `/admin/reports`, `/admin/notifications`, `/admin/settings`

| Width | Routes opened | Console / page errors | Pages wider than the screen |
|---|---|---|---|
| 1440px | 37 | 0 | 0 |
| 768px | 37 | 0 | 0 |
| 390px | 37 | 0 | 0 |
| 360px | 37 | 0 | 0 |

### B5. Public pages at four widths

11 public routes (home, destinations, destination detail, packages, package detail, about, contact, login, register, forgot password, 404) × 1440/768/390/360 px: **44/44** rendered with no console errors and no horizontal overflow.

### B6. Other verification

| Check | Result |
|---|---|
| Production build (`npm run build`) | ✅ Passes |
| Lint (`npm run lint`) | ✅ 0 errors · 10 warnings (React fast-refresh export hints, `Date` read during render, one setState inside an effect) — non-critical |
| Itinerary PDF and receipt PDF | ✅ Valid PDF files; rendered to images and inspected: layout, amounts, "DEMO PAYMENT" label correct |
| Photo IDs used in code | ✅ All photo IDs load from Unsplash and show the place named (checked in your desktop browser in Phase 1). New photo-library entries reuse only those IDs |
| Visual review | ✅ Screenshots reviewed at desktop and phone for overview, trip detail, checkout, demo payment, booking detail, partner overview, admin users, package detail reviews |

### B7. Bugs found during QA and fixed

| Bug | Root cause | Fix | Retested |
|---|---|---|---|
| Horizontal scroll on phones (traveller, partner, admin overviews; availability) | Grid items default to `min-width: auto`, so long status badges widened the column; a chart helper element overflowed the root | `.grid > * { min-width: 0 }` and `overflow-x: clip` on `html`/`body`; status grid made single-column on phones | ✅ 0 overflow at 360/390 |
| Review page navigated during render | `setParams` was called while rendering | Moved into an effect | ✅ |
| Missing React keys in detail lists | JSX values inside arrays | Added keys | ✅ lint |
| `useResource` read refs during render (could show stale data) | Implementation detail | Rewrote hook with derived state keyed on query | ✅ all suites |
| Package card showed "Maldives, Maldives" | Destination name equals country | Show one name | ✅ |
| Placeholder-style seed names ("Guest 2") | Seed generator | Realistic companion names | ✅ |
| Trip form "Travellers" label pointed at a non-input | Wrong `aria-labelledby` | Proper label id | ✅ |
| Double heading on admin settings | Shared settings page rendered its own H1 | `embedded` mode | ✅ |

### B8. NOT VERIFIED (environment limits — stated honestly)

| Item | Why it could not be verified |
|---|---|
| Running on **your** Windows ARM64 computer (`npm install`, `npm run dev`) | No terminal access to the PC at that time |
| Real photographs inside these automated screenshots | The cloud workspace cannot reach images.unsplash.com; tests used placeholder images. Photos were checked separately in Phase 1 |
| OpenStreetMap tiles on the trip map | Tile server unreachable from the workspace; markers and route were verified, the base map imagery was not |
| Browsers other than Chrome (Firefox, Safari), real phones, screen readers | Only headless Chrome was available. Keyboard focus and ARIA were reviewed in code, not with assistive technology |
| Drag-and-drop reordering with a mouse | Arrow-button reordering was tested; HTML5 drag was not automated |
| Anything involving a real backend, database, JWT or email | Does not exist yet (your Phase 4) |

### B9. Handover checks (added 6 December 2026)

| Check | Result |
|---|---|
| Files on your D: drive vs tested build (112 files, byte comparison) | ✅ Identical, except favicon metadata added during transfer |
| `npm install` on your computer | ✅ Evidence: `client/node_modules` and `package-lock.json` present, including `win32-arm64` native packages. Not run by the tester |
| Backend source code present | ✅ None — `server/` holds only `README.md`; no Express/Mongoose/bcrypt/JWT imports in `client/src` |
| Every frontend API call listed in the spec | ✅ 89 distinct method + path pairs from `client/src/services` all appear in `API_SPECIFICATION.md` tables |
| API mode with no backend (`VITE_USE_MOCK=false` build) | ✅ 6 public pages: no uncaught errors; catalogue pages and sign-in show "Cannot reach the Voyara server"; demo accounts hidden |
| Regression after the integration fixes | ✅ See re-run counts below |

Re-run after the integration fixes (6 December 2026, mock mode, production build): journeys **76/76**, flows **36/36**,
reset checks **5/5**, trip-from-booking **3/3**, dashboard smoke **37 routes at 1440px and 390px — 0 console errors, 0 horizontal overflow**.
