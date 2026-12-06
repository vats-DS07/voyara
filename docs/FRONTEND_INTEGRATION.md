# Voyara — Frontend ↔ Backend Integration Contract

What the React app sends and what the API in `server/` returns. Every API call lives in `client/src/services/*.js`; the
shapes below are produced by `server/utils/presenters.js`.

```js
export const listTrips = (params) =>
  USE_MOCK
    ? mock(() => { /* optional browser-only preview */ })
    : http.get('/trips', params)          // ← the Express API
```

## 1. Modes

- **Default: real API.** `client/src/services/api.js` uses the API unless `VITE_USE_MOCK=true`. Base URL: `VITE_API_URL`,
  default `http://localhost:5000/api`. Restart `npm run dev` after changing `client/.env`.
- **Preview (`VITE_USE_MOCK=true`):** the original browser-only demo store; nothing reaches MongoDB. Kept only for offline demos.
- With the API stopped, pages show "Cannot reach the Voyara server" instead of crashing.

## 2. Envelope rules (must match exactly)

| Situation | The API returns | Frontend helper |
|---|---|---|
| Single object | `{ "data": { … } }` (or the object itself) | `http.get/post/patch/put/del` unwraps `data` |
| Paginated list | `{ "data": [ … ], "page": 1, "totalPages": 3, "total": 25 }` | `http.list` → `{ items, page, totalPages, total }` |
| Plain list (no pagination) | `{ "data": [ … ] }` | `http.get` → the array |
| Login / register | `{ "token": "<jwt>", "user": { … } }` | stored as `voyara_token` / `voyara_user` |
| Any error | `{ "message": "…", "errors": { "field": "…" } }` with a proper status | interceptor → `{ status, message, errors }` |

**Paginated (`http.list`)** — must include `data` as an array: `/destinations`, `/packages`, `/packages/:id/reviews`, `/bookings/mine`,
`/partner/bookings`, `/admin/bookings`, `/partner/packages`, `/partner/reviews`, `/admin/reviews`, `/admin/users`,
`/admin/destinations`, `/admin/packages`, `/notifications` (plus `unreadCount`), `/trips/:id/expenses` (plus `summary`).

**Plain arrays (`http.get`)** — `/trips`, `/payments/history`, `/reviews/eligible`, `/reviews/mine`, `/users/me/travellers`,
`/users/me/activity`, `/destinations/suggest`, `/destinations/recommended`.

**401** on any request except the auth forms signs the user out and sends them to `/login?redirect=…`. **403** shows the message.
**404** on a detail page shows the not-found state.

## 3. Conventions the frontend relies on

| Topic | Rule | Why it matters |
|---|---|---|
| IDs | Every document exposes `_id` (string) | Used in URLs and keys |
| Departure IDs | Each `departures[]` item exposes **`id`** (string). Mongoose sub-documents have `_id`; add `id` (e.g. `toJSON: { virtuals: true }` on the departure schema, or map it) | Departure pickers, availability table and `departureId` in bookings use `d.id` |
| Destination links | Packages expose **`destinationSlug`** (string) **and** a `destination` object `{ _id, slug, name, country, bestSeason, coordinates }`. Trips expose **`destination`** as the **slug** string and `destinationInfo { slug, name, country, image, coordinates }` | The DB design stores ObjectId references. Store the ref, but return these fields. Requests send slugs: `POST /trips { destination: "kyoto" }`, `POST /partner/packages { destinationSlug: "kyoto" }`, `GET /packages?destination=kyoto` — look the destination up by slug |
| Partner on packages | `partner` is an object `{ _id, name, city, since, verified }` where `name` is the **business name**; also send `partnerId` | Cards show "by {partner.name}" + verified badge |
| Dates | Date-only fields are returned as **`"YYYY-MM-DD"`** strings: `startDate`, `endDate`, `departureDate`, `departures[].startDate`, expense `date`. Timestamps (`createdAt`, `paidAt`, `at`) can be ISO strings | Date inputs need `YYYY-MM-DD`; "upcoming" checks compare strings. The forms now also trim ISO values defensively (`dateOnly()`), but return date-only strings to be safe |
| Money | Whole rupees as numbers (`164000`) | Formatted by `formatPrice()` |
| Images | Either an Unsplash photo id (seed data) or a full URL (uploads) | `photo()` accepts both |
| Booleans in forms | `acceptPolicy: true` is sent with bookings; validate it | Checkout requires it |

## 4. Response shapes by screen

Fields in **bold** are computed by the API (not stored as-is).

### Auth / user — `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `GET /users/me`
```json
{ "token": "…", "user": { "_id": "…", "name": "Aarav Mehta", "email": "…", "role": "traveller", "status": "active",
  "phone": "+91…", "interests": ["mountains"], "savedTravellers": [{ "_id": "…", "fullName": "Isha Mehta", "age": 27 }],
  "partnerProfile": { "businessName": "…", "city": "…", "since": 2016, "verified": true, "website": "", "description": "" } } }
```
Never include `password`, `passwordResetToken`. `POST /auth/forgot-password` returns `{ message }` only (the preview-only `previewLink` is never returned by the API).

### Destination — list item and `GET /destinations/:slug`
All stored fields (see DATABASE_DESIGN) plus **`startingPrice`** (cheapest published package or stored value), **`packageCount`**,
**`rating`** (average approved review rating across its packages, or `null`).

### Package — list item and `GET /packages/:slug`
Stored fields plus: `partnerId`, **`partner { _id, name, city, since, verified }`**, **`destination { … }`**, `destinationSlug`,
**`rating`** (or `null`), **`reviewCount`**, `cancellationPolicy`, `cancellationTiers`, and each departure
`{ id, startDate, seatsTotal, seatsBooked, isOpen, `**`seatsLeft`**` }`.
Partner list (`/partner/packages`) adds **`openDepartures`**, **`pendingRequests`**. Partner detail (`/partner/packages/:id`) adds
**`bookingsByDeparture`** `{ "<departureId>": count }`.

### Review — `GET /packages/:id/reviews`, `/reviews/mine`, `/partner/reviews`, `/admin/reviews`
`{ _id, booking, traveller, package, rating, title, comment, status, partnerReply, createdAt, `**`authorName`**`, `**`packageTitle`**`, `**`packageSlug`**` }`

### Trip — `GET /trips` (array) and `GET /trips/:id`
`{ _id, title, destination (slug), startDate, endDate, travellers, budget, notes, status, booking, createdAt,`
**`destinationInfo`**`, `**`days`**` (inclusive day count), `**`daysUntilStart`**`, `**`itemCount`**`, `**`plannedCost`**` (sum of item estimatedCost), `**`spent`**` (sum of expenses) }`.
Detail adds **`items`**: itinerary items sorted by `day`, then `order`:
`{ _id, trip, day, order, title, type, startTime, durationMinutes, estimatedCost, notes, location: { name, lat, lng } | null }`.

### Expenses — `GET /trips/:id/expenses`
`{ data: [ { _id, title, category, amount, date, notes } ], summary: { budget, spent, remaining, byCategory: [{ category, total }] } }`
`byCategory` lists all six categories (`stay, transport, food, activities, shopping, other`) even when 0.

### Booking — lists and `GET /bookings/:id`
Stored fields (`reference, traveller, package, partner, departureId, departureDate, travellersCount, travellerDetails, contact,
pricePerPerson, totalAmount, status, payment, statusHistory, cancellation, partnerNote, adminNote, createdAt`) plus:
- **`packageInfo`** `{ _id, slug, title, image, durationDays, cancellationPolicy, cancellationTiers, destinationName }`
- **`travellerInfo`** `{ _id, name, email }`, **`partnerInfo`** `{ _id, name, city, since, verified }`
- **`review`** `{ _id, rating, status } | null`

Detail only: **`daysUntilDeparture`**, **`seatsLeftOnDeparture`**, **`refundPercentNow`** (from the tiers), and for travellers **`tripId`** (linked trip or `null`).
Partner lists exclude `pending_payment` bookings.

### Saved — `GET /saved`
```json
{ "data": { "destinations": [ /* destination objects */ ], "packages": [ /* package objects */ ],
            "ids": ["destination:<id>", "package:<id>"] } }
```
`POST /saved/toggle { itemType, itemId }` → `{ "saved": true | false }`.

### Notifications — `GET /notifications?unread=true&page=1&limit=10`
List envelope plus **`unreadCount`**. Items `{ _id, type, title, message, link, isRead, createdAt }`.
`PATCH /notifications/:id/read` body **`{ isRead: true | false }`** (the UI can mark as unread too).

### Stats
- `GET /partner/stats` → `{ packages: { published, draft, pending }, bookings: { requested, confirmed, cancellationRequests, completed },
  revenueMock, averageRating, bookingsByMonth: [{ month: "2026-12", count, amount }] (last 6 months), revenueByPackage: [{ title, amount }],
  upcomingDepartures: [{ id, startDate, seatsTotal, seatsBooked, seatsLeft, packageId, packageTitle }] (max 5) }`
- `GET /admin/stats` → `{ users: { travellers, partners, suspended, unverifiedPartners }, destinations: { active, total },
  packages: { published, pending }, reviews: { pending }, bookings: { total, byStatus: [{ status, count }] }, revenueMock,
  bookingsByMonth: [...], topDestinations: [{ name, count }], recentActivity: [{ _id, text, link, at, userName }] }`
- `GET /admin/users` items add **`bookingCount`**, **`packageCount`**.

## 5. Validation error keys (the `errors` object)

Return field errors under these exact keys so messages appear under the right input:

| Form | Keys |
|---|---|
| Register / login | `name`, `email`, `password` (login uses `message` only) |
| Profile | `name`, `phone`, `businessName`, `website` |
| Change password | `currentPassword`, `newPassword` · Reset: `password` |
| Saved traveller | `fullName`, `age` |
| Trip | `title`, `destination`, `startDate`, `endDate`, `travellers`, `budget` |
| Itinerary item | `title`, `day`, `type`, `startTime`, `estimatedCost`, `lat`, `lng` |
| Expense | `title`, `category`, `amount`, `date` |
| Booking | `departureId`, `travellersCount`, `travellerDetails`, `traveller_0_name`, `traveller_0_age` (index per traveller), `email`, `phone`, `acceptPolicy`; on duplicate (409) include **`existingId`** so the UI links to it |
| Review | `rating`, `title`, `comment` |
| Package | `title`, `destinationSlug`, `category`, `summary`, `durationDays`, `pricePerPerson`, `maxGroupSize`, `inclusions`, `images`, `itinerary`, `itinerary_0_title` (per day), `cancellationTiers` |
| Departure | `startDate`, `seatsTotal` |
| Destination | `name`, `country`, `continent`, `categories`, `tagline`, `description`, `bestSeason`, `bestMonths`, `images`, `lat`, `lng`, `startingPrice` |
| Reasons | `reason` (cancellation), `partnerNote` (reject), `moderationNote` (package), `note` (admin status), `partnerReply` |
| Settings | `platformName`, `supportEmail` |

## 6. What currently depends on browser storage or demo logic

| Item | Where | In API mode (default) |
|---|---|---|
| **All preview data** (users, destinations, packages, trips, bookings, reviews, notifications…) | `src/store/demoStore.js` (`localStorage` key `voyara_demo_db`), seeded by `src/store/seed.js` | Not used in API mode (the default). The module is still bundled and writes its seed to localStorage on load — harmless |
| Preview rules (seat limits, status machine, refunds, ownership, duplicate checks) | `USE_MOCK` branches in `src/services/*.js` | Enforced by the server (`server/controllers/`). The frontend still validates forms for quick feedback; the server is the authority |
| Demo login buttons and plain-text demo passwords | `services/authService.js`, `pages/public/Login.jsx` | The buttons fill in the seeded demo accounts; the API checks passwords with bcrypt |
| Session | `localStorage` keys `voyara_token`, `voyara_user` | Kept: the JWT from the API is stored here and sent as `Authorization: Bearer` |
| Password-reset link shown on screen | `pages/public/ForgotPassword.jsx` (only if the API returns `previewLink`) | The API never returns the link. No email service is configured: in development the link is printed in the API terminal |
| Newsletter sign-ups | `pages/public/Home.jsx` → `catalogService.subscribeNewsletter` | Stored in MongoDB via `POST /api/newsletter` (`subscribers` collection) |
| "Reset demo data" button | `pages/admin/PlatformSettings.jsx` | Hidden in API mode |
| Preview-mode badge | `components/layout/DashboardLayout.jsx` | Hidden in API mode |
| Recommendations | `catalogService.recommendDestinations` | `GET /destinations/recommended` — computed on the server from the user's `interests`, excluding saved destinations |
| Contact messages | `catalogService.submitContactMessage` | `POST /contact` → `messages` collection |
| Auto-refresh after changes | `hooks/useResource.js` refetches when demo data changes | In API mode pages call `reload()` after their own actions (already wired). The notification bell count and navbar name refresh on navigation/reload, not instantly — acceptable |
| Itinerary PDF, receipt PDF, CSV export, charts, map | Built in the browser from API data | No backend work needed |

## 7. Integration rules the API follows (and what breaks if they change)

| Risk | Symptom | Fix |
|---|---|---|
| Returning a list without `{ data: [...] }` | Blank list or `Cannot read properties of undefined` | Use the envelope in §2 |
| Departure `_id` but no `id` | Departure radio buttons do nothing; bookings fail validation | Expose `id` (§3) |
| Returning `destination` as an ObjectId only | Cards show no place name; trip form shows no selection | Populate and shape as §3 / §4 |
| Dates returned as `2027-04-18T00:00:00.000Z` | Mostly handled (`dateOnly()`), but string comparisons for "upcoming" can be off by time zone | Return `YYYY-MM-DD` |
| Field errors without `errors` object | Only a toast, no message under the input | Return `{ message, errors: { field: "…" } }` with status 400 |
| Forgetting CORS | Every request fails with "Cannot reach the Voyara server" | `cors({ origin: process.env.CLIENT_URL })` |
| Changing `.env` without restarting Vite | App stays in preview mode | Restart `npm run dev` |
| Seat counts updated with read-then-save | Two travellers get the last seat | One conditional atomic `$inc` (DATABASE_DESIGN §3.3) |
| Trusting `totalAmount`, `partner` or `traveller` from the request body | Price tampering / acting as another user | Compute on the server; take the user from the JWT |
| A 401 from a protected route | User is signed out and sent to `/login` | Expected behaviour; make sure login itself returns 401 only for wrong credentials |
