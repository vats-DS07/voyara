# Voyara — Backend Implementation Roadmap (Phase 4)

The backend in `server/` was built in this dependency order. Every module's "done when" test was run against MongoDB Atlas —
see the **Status** table below and `TEST_REPORT.md` Part A.

References: `API_SPECIFICATION.md` (endpoints), `DATABASE_DESIGN.md` (models), `FRONTEND_INTEGRATION.md` (exact shapes the UI expects).

## Dependency map

```
M1 Project setup
 └─ M2 Database connection
     └─ M3 User model + auth (register, login, me)
         └─ M4 Middleware (protect, authorize, validation, errors)
             ├─ M5 Destinations ──────────────┐
             │   └─ M6 Packages + departures ─┼─ M8 Bookings + mock payment ─┬─ M9 Reviews
             │                                │                              └─ M10 Notifications & activity*
             ├─ M7 Trips, itinerary, expenses ┘ (needs M5; "trip from booking" needs M8)
             ├─ M11 Profile extras (saved travellers, saved items, password reset, contact, settings)
             └─ M12 Admin & partner stats (needs M5–M9)
 M13 Seed script (needs all models; start a small version after M5 and grow it)
```
\*Notifications are *written* by M8/M9 actions; build the model with M8 and the read endpoints in M10.

## Modules

| # | Module | Depends on | Endpoints | Screens it unlocks (with `VITE_USE_MOCK=false`) | Done when |
|---|---|---|---|---|---|
| **M1** | Project setup: `npm init`, Express app, `nodemon`, `dotenv`, `cors`, JSON body parsing, folder structure (`server/README.md`), `.env` + `.env.example` | — | `GET /api/health` | — | `GET /api/health` → `{ "status": "ok" }` from the browser and Postman; CORS allows `http://localhost:5173` |
| **M2** | MongoDB Atlas cluster, connection string in `.env`, connect with Mongoose before `app.listen`, handle failures | M1 | — | — | Console shows "MongoDB connected"; a wrong password shows a clear error and exits |
| **M3** | `User` model (validation, `select: false` password, bcrypt pre-save hook), JWT signing, register / login / me | M2 | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `GET /users/me` | Register, Login, sign-out, role redirect | Postman: register → login → `/auth/me` with `Bearer` token. Password is a bcrypt hash in Atlas. Duplicate email → 409 |
| **M4** | `protect`, `authorize(...roles)`, request validation, central error handler (ValidationError → 400, CastError → 404, duplicate key → 409), 404 handler, rate limit on login | M3 | applies to all private routes | Dashboards load the signed-in user; wrong role is blocked server-side | A traveller token gets **403** on any `/api/admin/*`; no token gets **401**; errors use `{ message, errors }` |
| **M5** | `Destination` model, public list (filters, sort, pagination, text search), detail by slug, suggest, admin CRUD + `isActive` | M4 | §3 + `/admin/destinations…` | Home, Explore destinations, Destination detail, Admin → Destinations | Admin creates a destination in Postman; it appears on `/destinations`; hidden ones do not |
| **M6** | `Package` model with embedded departures (`id` exposed), partner CRUD + submit/archive, departures CRUD, admin moderation/feature, public list/detail with `seatsLeft`, rating fields | M5 | §4 | Explore packages, Package detail, Partner → Packages / Availability, Admin → Packages | Partner creates a draft → adds a departure → submits; admin publishes; it appears publicly; another partner gets 404 editing it |
| **M7** | `Trip`, `ItineraryItem`, `Expense` models; owner-scoped CRUD; reorder (bulk write); cascade delete; computed fields (`days`, `spent`…) | M5 (destination lookup) | §5–§7 | My trips, Trip planner, Itinerary builder, Map, Budget & expenses | Traveller builds a trip with items and expenses; a second traveller gets **404** on its URL; deleting the trip removes items and expenses |
| **M8** | `Booking` model, reference generator, booking creation with all checks, **mock payment** with atomic seat reservation, cancellations with refund tiers, partner confirm/reject, admin status changes, `Notification` model (written on each event) | M6, M7 (for `trips/from-booking`) | §8 + `/trips/from-booking/:id` | Checkout, Demo payment, My bookings, Booking detail (all roles), Partner booking requests, Admin bookings | Two Postman requests paying for the last seat at the same time → one **409**; duplicate booking → 409 with `existingId`; partner of another package → 404 |
| **M9** | `Review` model: create only for own completed booking (unique per booking), moderation, partner reply, rating aggregation into packages | M8 | §9 + `/reviews/eligible`, `/partner/reviews` | Reviews (traveller, partner, admin), package page reviews | Reviewing a non-completed booking → 409; approving updates the package rating |
| **M10** | Notification read endpoints, activity log | M8 | §11 + `/users/me/activity` | Notification bell and page, Recent activity | Unread count drops when marked read; users only see their own |
| **M11** | Saved items (`/saved`, `/saved/toggle`), saved travellers, profile update, change password, forgot/reset password (hashed token, 30-min expiry, email or console log in dev), contact messages, settings (`/settings/public`, `/admin/settings`), recommendations | M4 (+ M5/M6 for saved items) | §2, §10, §16 | Saved, Profile & settings, Forgot/Reset password, Contact, maintenance banner | Reset token works once and expires; saving twice does not duplicate |
| **M12** | Admin users (suspend/verify), `/admin/stats`, `/partner/stats` with aggregation pipelines | M5–M9 | §12, §13 | Admin overview/users/reports, Partner overview/analytics | Dashboard numbers equal counts you check in Atlas |
| **M13** | Seed script: demo accounts for all three roles (bcrypt-hashed), destinations, packages, a few bookings/reviews; `npm run seed` | all models | — | Demo credentials work | One command resets the database to the demo state |

## Status

| # | Module | Main files | Status |
|---|---|---|---|
| M1 | Project setup | `server.js`, `app.js`, `package.json`, `scripts/setup-env.js` | Done — `/api/health` → `{status:"ok"}` (tested) |
| M2 | Database connection | `config/db.js` (with public-DNS retry for SRV lookups) | Done — connected to Atlas `voyara` (tested) |
| M3 | Users + auth | `models/User.js`, `controllers/authController.js`, `utils/token.js` | Done — register/login/me, bcrypt, duplicate 409 (tested) |
| M4 | Middleware | `middleware/authMiddleware.js`, `errorMiddleware.js`, `rateLimiter.js` | Done — 401/403/404/400/409 behaviour (tested) |
| M5 | Destinations | `models/Destination.js`, `controllers/destinationController.js` | Done (tested) |
| M6 | Packages + departures | `models/Package.js`, `controllers/packageController.js`, `partnerPackageController.js`, `adminController.js` | Done (tested) |
| M7 | Trips, itinerary, expenses | `models/Trip.js`, `ItineraryItem.js`, `Expense.js`, `controllers/tripController.js` | Done (tested) |
| M8 | Bookings + mock payment | `models/Booking.js`, `controllers/bookingController.js`, `paymentController.js`, `utils/reference.js` | Done — incl. last-seat race (tested) |
| M9 | Reviews | `models/Review.js`, `controllers/reviewController.js`, `utils/ratings.js` | Done (tested) |
| M10 | Notifications + activity | `models/Notification.js`, `Activity.js`, `controllers/notificationController.js`, `utils/notify.js` | Done (tested) |
| M11 | Profile extras | `controllers/userController.js`, `savedController.js`, `publicController.js` | Done (tested) |
| M12 | Stats | `controllers/statsController.js` | Done — shapes verified; partner/admin dashboards render (tested) |
| M13 | Seed | `seed/seed.js`, `seed/demoData.json` | Done — 104 documents validated, loaded into Atlas |

## Next

- **Deployment:** Atlas → Render (API) → Vercel (client); steps in `README.md`.
- **Git:** create the repository and commit in meaningful steps (the handbook asks for commit history).
- **Viva:** `VIVA_GUIDE.md` explains each concept with the file to open.
