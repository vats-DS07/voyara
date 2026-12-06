# Voyara — REST API Specification

> Implemented in **`server/`**: routes in `server/routes/`, handlers in `server/controllers/`, middleware in `server/middleware/`.
> The React client (`client/src/services/`) calls exactly these URLs. **The exact request and response
> shapes each screen relies on — including computed fields, date formats and error keys — are in
> [`FRONTEND_INTEGRATION.md`](FRONTEND_INTEGRATION.md). Read it alongside this file.**

- **Base URL (local):** `http://localhost:5000/api`
- **Base URL (production):** `https://<your-render-service>.onrender.com/api`
- **Format:** JSON request and response bodies (`Content-Type: application/json`)
- **Auth:** `Authorization: Bearer <JWT>` header. The JWT payload should contain only `{ id, role }`, expire in 7 days, and be signed with `JWT_SECRET` from `.env`.

## Conventions

### Success shapes
| Case | Shape |
|---|---|
| Single resource | `{ "data": { ... } }` |
| List | `{ "data": [ ... ], "page": 1, "limit": 12, "total": 37, "totalPages": 4 }` |
| Auth | `{ "token": "<jwt>", "user": { "_id", "name", "email", "role" } }` |
| Action without a body | `{ "message": "Booking cancelled." }` |

### Error shape (every error)
```json
{ "message": "Human-readable summary", "errors": { "email": "Enter a valid email address." } }
```
`errors` is present only for validation failures. The client shows `message` in a toast and `errors.<field>` under inputs.

### Status codes used
| Code | Meaning in Voyara |
|---|---|
| 200 | OK |
| 201 | Created |
| 400 | Validation failed (bad or missing fields) |
| 401 | Not logged in, token missing/invalid/expired, or wrong email/password |
| 403 | Logged in but the role is not allowed (e.g. traveller calling an admin route) |
| 404 | Not found **or not owned by you** (don't reveal other users' data) |
| 409 | Conflict: duplicate email, duplicate booking, not enough seats, invalid status change |
| 429 | Too many requests (rate limits: 10 failed logins / forgot-password per 15 min; 10 new accounts per hour per IP) |
| 500 | Unexpected server error (log it; never send stack traces in production) |

### Query parameters for lists
`page` (default 1), `limit` (default 12, max 50), `sort` (e.g. `price-asc`, `price-desc`, `rating`, `newest`), plus filters listed per endpoint.

### Roles
`public` = no token · `any` = any logged-in user · `traveller` · `partner` · `admin`

---

## 1. Authentication — `/api/auth`

| Method | URL | Auth | Body | Success | Errors |
|---|---|---|---|---|---|
| POST | `/auth/register` | public | `{ name, email, password, role }` | 201 Auth shape | 400, 409 email exists |
| POST | `/auth/login` | public | `{ email, password }` | 200 Auth shape | 400, 401 wrong credentials, 403 suspended |
| GET | `/auth/me` | any | — | 200 `{ data: user }` | 401 |
| POST | `/auth/forgot-password` | public | `{ email }` | 200 `{ message }` — **same message whether or not the email exists** | 400, 429 |
| POST | `/auth/reset-password/:token` | public | `{ password }` | 200 `{ message }` | 400 weak password / token expired |
| PATCH | `/auth/change-password` | any | `{ currentPassword, newPassword }` | 200 `{ message, token }` — a fresh token for this browser; every token issued before the change is rejected from now on (401) | 400, 401 wrong current password |

**Validation**
- `name` 2–80 chars · `email` valid format, stored lowercase · `password` ≥ 8 chars with a letter and a number.
- `role` must be `traveller` or `partner`. **Reject `admin`** — admins are created by the seed script only.
- Logout is client-side (delete the token). Optionally add `POST /auth/logout` if you implement a token blacklist.

**Example — login**
```http
POST /api/auth/login
{ "email": "traveller@voyara.demo", "password": "Voyara@123" }
```
```json
200 OK
{ "token": "eyJhbGciOi...", "user": { "_id": "665f...", "name": "Aarav Mehta", "email": "traveller@voyara.demo", "role": "traveller" } }
```

---

## 2. Users — `/api/users`

| Method | URL | Auth | Body | Success |
|---|---|---|---|---|
| GET | `/users/me` | any | — | 200 `{ data: user }` |
| PATCH | `/users/me` | any | `{ name?, phone?, avatarUrl?, interests? }` (partners also `partnerProfile`) | 200 `{ data: user }` |
| DELETE | `/users/me` | any | `{ password }` | 200 `{ message }` |

`email`, `role` and `status` **cannot** be changed through `/users/me` — ignore or reject them (400).

---

## 3. Destinations — `/api/destinations`

| Method | URL | Auth | Notes |
|---|---|---|---|
| GET | `/destinations` | public | Filters: `q` (name/country/tagline), `category`, `continent`, `month` (1–12, matches `bestMonths`; anything else → 400), `featured=true`. Sort: `featured`, `price-asc`, `price-desc`, `rating`, `name`. Returns active only |
| GET | `/destinations/suggest?q=kyo` | public | Up to 6 `{ _id, name, slug, country }` — powers the hero search suggestions |
| GET | `/destinations/:slug` | public | 200 `{ data }`, 404 |
| POST | `/destinations` | admin | Body = Destination fields. 201, 400, 409 slug exists |
| PATCH | `/destinations/:id` | admin | Partial update. 200, 400, 404 |
| DELETE | `/destinations/:id` | admin | **Block (409)** if published packages reference it; suggest setting `isActive=false` instead |

---

## 4. Packages — `/api/packages`

### Public
| Method | URL | Notes |
|---|---|---|
| GET | `/packages` | `status=published` only. Filters: `q`, `destination` (slug), `category`, `duration` (`short` ≤4, `medium` 5–6, `long` ≥7), `maxPrice` (positive number, otherwise 400), `featured`. Sort: `featured`, `price-asc`, `price-desc`, `rating`, `duration`. Populate `destination` (name, slug, country) and `partner` (name, partnerProfile.businessName) |
| GET | `/packages/:slug` | Published only (404 otherwise). Departures include computed `seatsLeft` |

### Partner (owner only)
| Method | URL | Body | Success / errors |
|---|---|---|---|
| GET | `/partner/packages` | — | Own packages, any status |
| POST | `/partner/packages` | Package fields (no `partner`, `status`, `rating`) | 201 as `draft` |
| PATCH | `/partner/packages/:id` | Partial | 200. Editing a `published` package's price or itinerary sends it back to `pending_review` |
| POST | `/partner/packages/:id/submit` | — | `draft`/`rejected` → `pending_review`. 409 if no future departure |
| PATCH | `/partner/packages/:id/archive` | — | 200. 409 if it has `requested`/`confirmed` future bookings |
| POST | `/partner/packages/:id/departures` | `{ startDate, seatsTotal }` | 201. `startDate` in the future; `seatsTotal` ≤ `maxGroupSize` |
| PATCH | `/partner/packages/:id/departures/:depId` | `{ seatsTotal?, isOpen? }` | 200. 409 if new `seatsTotal` < `seatsBooked` |
| DELETE | `/partner/packages/:id/departures/:depId` | — | 409 if it has bookings — close it instead |

### Admin moderation
| Method | URL | Body | Notes |
|---|---|---|---|
| GET | `/admin/packages?status=pending_review` | — | All packages |
| PATCH | `/admin/packages/:id/status` | `{ status: 'published' \| 'rejected' \| 'archived', moderationNote? }` | `moderationNote` required when rejecting. Notifies the partner |
| PATCH | `/admin/packages/:id/featured` | `{ featured: Boolean }` | |

---

## 5. Trips — `/api/trips` (traveller, own only)

| Method | URL | Body | Notes |
|---|---|---|---|
| GET | `/trips` | — | Filter `status`. Sorted by `startDate`. Include `daysUntilStart` for the countdown |
| POST | `/trips` | `{ title, destination, startDate, endDate, travellers, budget?, notes? }` | 201. 400 if `endDate < startDate`, `travellers` outside 1–20 |
| GET | `/trips/:id` | — | Trip + destination + itinerary items grouped by day + expense total |
| PATCH | `/trips/:id` | Partial | If dates shrink, **400** when items exist on removed days (or move them — your choice, document it) |
| DELETE | `/trips/:id` | — | Deletes its itinerary items and expenses too |

## 6. Itinerary — `/api/trips/:tripId/items` (traveller, own trip only)

| Method | URL | Body | Notes |
|---|---|---|---|
| GET | `/trips/:tripId/items` | — | Sorted by `day`, `order` |
| POST | `/trips/:tripId/items` | `{ day, title, type?, location?, startTime?, durationMinutes?, estimatedCost?, notes? }` | 201. `order` = end of that day. `day` within trip length |
| PATCH | `/trips/:tripId/items/:itemId` | Partial (may include new `day`) | 200 |
| DELETE | `/trips/:tripId/items/:itemId` | — | 200 |
| PUT | `/trips/:tripId/items/reorder` | `{ day: 2, orderedIds: ["id3","id1","id2"] }` | Every id must belong to this trip and day. 400 otherwise |

## 7. Expenses — `/api/trips/:tripId/expenses` (traveller, own trip only)

| Method | URL | Body | Notes |
|---|---|---|---|
| GET | `/trips/:tripId/expenses` | — | `{ data: [...], summary: { budget, spent, remaining, byCategory: [{ category, total }] } }` |
| POST | `/trips/:tripId/expenses` | `{ title, category, amount, date, notes? }` | 201. `amount` > 0 |
| PATCH / DELETE | `/trips/:tripId/expenses/:expenseId` | Partial / — | |

---

## 8. Bookings — `/api/bookings`

### Traveller
| Method | URL | Body | Success | Errors |
|---|---|---|---|---|
| POST | `/bookings` | `{ packageId, departureId, travellersCount, travellerDetails: [{ fullName, age }], contact: { email, phone }, idempotencyKey }` | **201** `{ data: booking }` with `status: 'pending_payment'`, server-calculated `totalAmount`, generated `reference` | 400 validation · 404 package not published · 409 departure closed/past · 409 not enough seats · 409 duplicate `idempotencyKey` (return the existing booking instead if you prefer) |
| GET | `/bookings/mine` | — | List, filter `status` | |
| GET | `/bookings/:id` | — | Own booking only | 404 |
| POST | `/bookings/:id/cancel-request` | `{ reason }` | `confirmed` → `cancellation_requested`; response includes `refundPercent` from the policy | 409 wrong status or departure already started |
| POST | `/bookings/:id/cancel` | — | `pending_payment` → `cancelled` (nothing paid yet) | 409 |

**Server-side booking checks, in order**
1. Package exists and is `published`.
2. Departure exists, `isOpen`, `startDate` is in the future.
3. `travellersCount` is an integer ≥ 1, ≤ `maxGroupSize`, and `travellerDetails.length === travellersCount`.
4. Seats left (`seatsTotal − seatsBooked`) ≥ `travellersCount`.
5. No other active booking by this traveller for the same departure (duplicate prevention), and `idempotencyKey` unused.
6. `pricePerPerson` read from the database; `totalAmount = pricePerPerson × travellersCount`.
7. Generate a unique `reference` (e.g. `VYR-` + 4 + 4 random uppercase letters/digits, excluding look-alikes 0/O/1/I).

### Payments — **MOCK only** (`/api/payments`)
| Method | URL | Auth | Body | Notes |
|---|---|---|---|---|
| POST | `/payments/mock` | traveller | `{ bookingId, outcome: 'success' \| 'failure' }` | `outcome` other than these → 400; invalid `bookingId` → 404. Booking must be own and `pending_payment`. On success: claim the booking (`paymentLockedAt`; a second simultaneous payment of the same booking → 409), then **atomically** reserve seats (rolled back if the booking cannot be completed), set `payment = { status: 'paid', method: 'MOCK', transactionId: 'MOCK-…', paidAt }`, move to `requested`, notify partner. On failure: keep `pending_payment`, return 402 with message. 409 if seats were taken meanwhile |
| GET | `/payments/history` | traveller | — | Own bookings with payment info, newest first |

> No card number, CVV or bank detail is ever sent, stored or logged. The UI labels this step **"Demo payment — no money is taken."**

### Partner (bookings on own packages)
| Method | URL | Body | Notes |
|---|---|---|---|
| GET | `/partner/bookings` | — | Filters `status`, `packageId`, `from`, `to` |
| GET | `/partner/bookings/:id` | — | 404 if not on own package |
| PATCH | `/partner/bookings/:id/confirm` | — | `requested` → `confirmed`. Notify traveller |
| PATCH | `/partner/bookings/:id/reject` | `{ partnerNote }` (required) | `requested` → `rejected`; release seats; mock refund 100% |
| PATCH | `/partner/bookings/:id/cancellation` | `{ approve: Boolean }` | `cancellation_requested` → `cancelled` (release seats, mock refund per policy) or back to `confirmed` |

### Admin
| Method | URL | Notes |
|---|---|---|
| GET | `/admin/bookings` | All bookings, filters `status`, `partner`, `traveller`, date range |
| PATCH | `/admin/bookings/:id/status` | `{ status, note }` — must still respect the status machine |
| POST | `/admin/bookings/complete-past` | Marks `confirmed` bookings whose trip has ended as `completed` (or run this on a schedule) |

---

## 9. Reviews — `/api/reviews`

| Method | URL | Auth | Body / notes |
|---|---|---|---|
| GET | `/packages/:id/reviews` | public | Approved only, newest first, paginated |
| POST | `/reviews` | traveller | `{ bookingId, rating, title?, comment }`. Booking must be own and `completed`; one review per booking (409). Created as `pending` |
| GET | `/reviews/mine` | traveller | Own reviews with status |
| PATCH | `/reviews/:id` | traveller | Own, while `pending` |
| PATCH | `/partner/reviews/:id/reply` | partner | `{ partnerReply }` on own package reviews |
| GET | `/admin/reviews?status=pending` | admin | Moderation queue |
| PATCH | `/admin/reviews/:id/status` | admin | `{ status: 'approved' \| 'hidden' }`. Recalculate package rating |

## 10. Saved items — `/api/saved` (any logged-in user)

| Method | URL | Body | Notes |
|---|---|---|---|
| GET | `/saved` | — | `{ data: { destinations: [...], packages: [...], ids: ["destination:<id>", "package:<id>"] } }` — see FRONTEND_INTEGRATION §4 |
| POST | `/saved` | `{ itemType, itemId }` | 201; 409 if already saved (or return 200 — idempotent) |
| DELETE | `/saved/:itemType/:itemId` | — | 200 |

## 11. Notifications — `/api/notifications` (any)

| Method | URL | Notes |
|---|---|---|
| GET | `/notifications` | Own, newest first; `unreadCount` in the response |
| PATCH | `/notifications/:id/read` | Body `{ isRead: true \| false }` (the UI can mark unread). Own only |
| PATCH | `/notifications/read-all` | |
| DELETE | `/notifications/:id` | Own only |

## 12. Admin — `/api/admin`

| Method | URL | Body | Notes |
|---|---|---|---|
| GET | `/admin/stats` | — | `{ users: { travellers, partners }, packages: { published, pending }, bookings: { byStatus }, revenueMock: Number, bookingsByMonth: [{ month, count, amount }] }` — feeds Recharts |
| GET | `/admin/users` | — | Filters `role`, `status`, `q` |
| PATCH | `/admin/users/:id/status` | `{ status: 'active' \| 'suspended' }` | Admin cannot suspend themselves (400) |
| PATCH | `/admin/users/:id/partner-verify` | `{ verified: Boolean }` | |
| GET / PATCH | `/admin/settings` | `{ platformName?, supportEmail?, maintenanceMode? }` | Optional single-document `settings` collection |

## 13. Partner analytics

| Method | URL | Notes |
|---|---|---|
| GET | `/partner/stats` | `{ packages: { published, draft }, bookings: { requested, confirmed }, upcomingDepartures: [...], revenueMock, bookingsByMonth: [...], averageRating }` |

---

## 14. Middleware (`server/middleware/`)

| Middleware | What it must do |
|---|---|
| `protect` | Read the Bearer token, verify it with `JWT_SECRET`, load the user (without password), reject suspended users, attach to `req.user`. 401 on any failure |
| `authorize(...roles)` | 403 if `req.user.role` is not in the allowed list |
| `validate` | Check required fields, types, ranges; respond 400 with `errors` per field |
| `errorHandler` | Last middleware: turns thrown errors into the error shape; maps Mongoose `ValidationError` → 400, `CastError` (bad ObjectId) → 404, duplicate key `11000` → 409 |
| `notFound` | Unknown routes → 404 `{ message: "Route not found" }` |
| Rate limiting | On `/auth/login` and `/auth/forgot-password` (e.g. 10 requests / 15 min / IP) |

## 15. Environment variables (`server/.env`, never committed)

| Name | Example | Purpose |
|---|---|---|
| `PORT` | `5000` | Local port (Render sets its own) |
| `MONGODB_URI` | `mongodb+srv://…` | Atlas connection string |
| `JWT_SECRET` | long random string | Signs tokens |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin (your Vercel URL in production) |
| `NODE_ENV` | `development` | Hides stack traces in production |

Client side (`client/.env`, optional): `VITE_API_URL` (default `http://localhost:5000/api`); `VITE_USE_MOCK=true` switches the UI back to the browser-only preview.

---

## 16. Additional endpoints the finished frontend calls

These were added while building the dashboards. Every service function in `client/src/services/` lists the exact URL in its
`http.*` branch — search for `http.` to see them all in one place.

| Method | URL | Auth | Purpose / notes |
|---|---|---|---|
| GET | `/destinations/recommended` | traveller | Up to 3 destinations matching the user's `interests` (rule-based, not AI), excluding saved ones |
| POST | `/contact` | public | `{ name, email, topic, message }` — store in a `messages` collection |
| GET | `/settings/public` | public | `{ maintenanceMode, allowPartnerSignups }` for the site banner and register form |
| GET / PATCH | `/admin/settings` | admin | Full settings document |
| GET | `/admin/destinations` | admin | All destinations including inactive, with `packageCount` |
| GET | `/admin/destinations/:id` | admin | One destination for the edit form |
| GET | `/admin/packages/:id` | admin | Any package in any status |
| GET | `/partner/packages/:id` | partner | Own package with `bookingsByDeparture` counts |
| GET | `/partner/reviews` | partner | Approved reviews on own packages; filter `unanswered=true`, `packageId` |
| GET | `/reviews/eligible` | traveller | Own `completed` bookings without a review |
| GET / POST | `/users/me/travellers` | traveller | Saved co-travellers `{ fullName, age }` (validation: name ≥ 2 chars, age 0–120, no duplicate names) |
| PATCH / DELETE | `/users/me/travellers/:id` | traveller | Edit / remove a saved traveller |
| GET | `/users/me/activity?limit=8` | any | Recent activity entries for the signed-in user |
| POST | `/saved/toggle` | traveller | `{ itemType, itemId }` → `{ saved: true \| false }` |
| POST | `/trips/from-booking/:bookingId` | traveller | Creates a trip from a paid booking: dates, travellers, the package's day plan as itinerary items and the package cost as an expense. Returns the existing trip if one is already linked |
| POST | `/auth/reset-password/:token` | public | `{ password }`. Token from `/auth/forgot-password`; one use, 30-minute expiry. No email service is configured: in development the link is printed in the API terminal |
| GET | `/health` | public | `{ status: "ok" }` |
| POST | `/newsletter` | public | `{ email }` → stored once in `subscribers` (201, idempotent) |
| POST | `/saved` / DELETE `/saved/:itemType/:itemId` | any | Save / remove without toggling |
| GET | `/partner/bookings/:id` | partner | Booking detail on an own package |

### Response details the UI relies on
- Booking detail (`GET /bookings/:id`) includes `daysUntilDeparture`, `seatsLeftOnDeparture`, `refundPercentNow` and, for travellers, `tripId`.
- Package objects include `destination { slug, name, country, bestSeason }`, `partner { _id, name, city, since, verified }`, `rating`, `reviewCount`, and `seatsLeft` on each departure.
- Lists return `{ data, page, totalPages, total }`; notifications also return `unreadCount`; expenses also return `summary { budget, spent, remaining, byCategory }`.
- When bookings are paused (`maintenanceMode`), `POST /bookings` returns **503** with a message.
