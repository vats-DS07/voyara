# VOYARA — Backend Concepts and Viva Preparation

A plain-language tour of how the backend works, with the file to open for each idea, followed by likely viva questions and
model answers. Open the named file while reading each section.

---

## 1. The big picture

```
Browser (React, port 5173)
   │  HTTP request: method + URL + JSON body + "Authorization: Bearer <token>"
   ▼
Express API (server/, port 5000)
   app.js → routes/*.js → middleware (protect, authorize) → controllers/*.js → models/*.js (Mongoose)
   ▲                                                                              │
   │  JSON response { data } or { message, errors }                               ▼
   └──────────────────────────────────────────────────────────────────── MongoDB Atlas (database "voyara")
```

- **Client–server:** React never touches the database. It asks the API; the API decides what is allowed.
- **REST:** each URL names a resource (`/api/trips/:id`), the HTTP method says what to do (`GET` read, `POST` create,
  `PATCH` update part, `PUT` replace, `DELETE` remove), and the status code says how it went (200, 201, 400, 401, 403, 404, 409, 503).
- **Stateless:** the server keeps no session in memory. Every request carries the JWT, so any server instance can answer it.

## 2. Start-up — `server.js`, `config/db.js`, `app.js`

1. `import 'dotenv/config'` runs first and copies `server/.env` into `process.env`. It must be the first import because ES module
   imports are all loaded before any other line runs.
2. `server.js` stops with a clear message if `MONGODB_URI` or `JWT_SECRET` is missing.
3. `connectDB()` connects Mongoose to Atlas. Only after it succeeds does `app.listen(PORT)` open the port — so the API never
   accepts requests it cannot answer.
4. `app.js` builds the Express app in this order: `helmet` → `cors` → `express.json()` → health route → feature routers → `notFound` →
   `errorHandler`. **Order matters**: the body parser must run before controllers read `req.body`, and the error handler must be last.

**Why split `app.js` and `server.js`?** `app.js` describes *what the API does*; `server.js` decides *how it starts*
(environment, database, port). It keeps each file small and lets the app be imported without starting a server.

## 3. Middleware

A middleware is a function `(req, res, next)` that runs between the request arriving and the controller. It can read or change
`req`, answer early (e.g. 401), or call `next()` to continue.

| File | Middleware | What it does |
|---|---|---|
| `app.js` | `helmet()` | Adds security headers to every response (no MIME sniffing, no framing, strict referrer policy, HSTS in production) and removes `X-Powered-By` |
| `app.js` | `cors(...)` | Lets only `CLIENT_URL` (the React app) call the API from a browser |
| `app.js` | `express.json()` | Turns the JSON body into `req.body` (100 kB limit) |
| `middleware/authMiddleware.js` | `protect` | Reads `Authorization: Bearer <token>`, verifies it with `JWT_SECRET`, loads the user from MongoDB, blocks suspended users, sets `req.user` |
| `middleware/authMiddleware.js` | `authorize('admin')` | Returns **403** unless `req.user.role` is in the list |
| `middleware/rateLimiter.js` | `authLimiter` | Max 10 failed sign-in / reset attempts per IP per 15 minutes |
| `middleware/rateLimiter.js` | `registerLimiter` | Max 10 new accounts per IP per hour (stops mass sign-ups) |
| `middleware/errorMiddleware.js` | `notFound`, `errorHandler` | Unknown URL → 404; every thrown error → `{ message, errors }` with the right status |

**Express 5 detail:** if an `async` controller throws (or a promise rejects), Express 5 passes the error to `errorHandler`
automatically, so no `try/catch` or "asyncHandler" wrapper is needed in each controller.

## 4. Authentication — `controllers/authController.js`, `models/User.js`, `utils/token.js`

- **Register:** validate name/email/password/role → reject `role: 'admin'` (admins only come from the seed) → check the email is
  unused (409) → `User.create(...)`. The model's `pre('save')` hook replaces the plain password with
  `bcrypt.hash(password, 12)` before it reaches the database.
- **bcrypt** is a slow, salted, one-way hash. *Salted*: a random value is mixed in, so two users with the same password get
  different hashes. *Slow* (cost 12 ≈ 4,096 rounds): guessing millions of passwords is impractical. *One-way*: the password
  cannot be recovered, only compared with `bcrypt.compare`.
- **Login:** find the user **with** `+password` (it is `select: false` everywhere else) → `matchPassword()` → same
  "Email or password is incorrect" message for an unknown email and a wrong password, so attackers cannot discover which emails exist.
- **JWT:** `jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '7d' })`. A JWT has three parts — header, payload, signature. The
  payload is readable by anyone (so no secrets in it); the signature proves the server created it and nobody changed it.
  The React app stores it in `localStorage` and Axios sends it on every request.
- **Why load the user again in `protect`?** The token could be older than a role change or a suspension. Reading the user from
  MongoDB on every request makes suspension take effect immediately.
- **Old tokens after a password change:** when the password changes (change or reset), the `pre('save')` hook stores
  `passwordChangedAt`. `protect` compares it with the token's `iat` ("issued at") and rejects older tokens with 401
  (`user.changedPasswordAfter(payload.iat)`). So a stolen token stops working as soon as the owner changes the password.
  `change-password` returns a fresh token so the browser that made the change stays signed in.
- **Type checks before the database:** `login` rejects a password that is not a string (an object such as `{"$gt": ""}`
  could otherwise reach `bcrypt` and crash with 500). Ids from the request body are checked with `mongoose.isValidObjectId`
  before any `findOne`, because a JSON object in place of an id would act as a MongoDB filter (NoSQL injection).
- **Password reset:** a random 32-byte token is created; only its **SHA-256 hash** is stored, with a 30-minute expiry. The
  reset link holds the plain token. Using it once clears both fields. (No email service is configured; in development the link
  is printed in the API terminal.)

## 5. Authorization and ownership

Two different questions:

1. **Role (403):** "Is a traveller allowed to call admin routes?" → `authorize(...)` on the router, e.g.
   `router.use(protect, authorize('admin'))` in `routes/adminRoutes.js`.
2. **Ownership (404):** "Is this *particular* trip yours?" → the owner id is part of every query:
   `Trip.findOne({ _id: req.params.id, traveller: req.user._id })`. If nothing comes back the answer is **404**, not 403,
   so a user cannot even learn that someone else's trip id exists.

The owner is **never** taken from the request body: `createPackage` sets `partner: req.user._id`, `createBooking` copies
`pricePerPerson` from the database and computes `totalAmount` on the server, so a tampered request cannot change price or owner.

## 6. Mongoose models

- A **schema** lists fields, types, required/min/max/enum/regex rules and indexes; `mongoose.model('Trip', schema)` gives
  the class used for queries.
- `timestamps: true` adds `createdAt` / `updatedAt`.
- **References** (`ref: 'Destination'`) store an ObjectId; `.populate('destination', 'name slug')` replaces it with the
  document's chosen fields when reading.
- **Embedded vs referenced:** departures are **embedded** inside a package (they only exist with that package and are always read
  with it). Itinerary items are a **separate collection** because they are added, edited, moved and reordered one at a time.
- **Indexes:** unique `email`, unique `slug`, unique `reference`, unique `{user, itemType, item}` for saved items, unique
  `booking` on reviews (one review per booking), and query indexes such as `{ traveller: 1, startDate: 1 }`.
- Calendar dates are `YYYY-MM-DD` strings (see `DATABASE_DESIGN.md` §2) to avoid time-zone shifts.

## 7. Controllers, validation and errors

- Each controller validates input **on the server** with small helpers (`utils/validators.js`) and throws
  `httpError(400, 'Check the highlighted fields.', { title: '…' })`. The `errors` keys match the React form fields, so each
  message appears under the right input.
- Mongoose's own validation is a second safety net; `errorHandler` converts `ValidationError` → 400, a bad id (`CastError`) → 404,
  a duplicate unique key (code `11000`) → 409, invalid JSON → 400. In production, 500 errors hide internal details.
- **Presenters** (`utils/presenters.js`) shape documents into the exact JSON the screens need — e.g. a package gets
  `partner { name, verified }`, `destinationSlug`, and `seatsLeft` per departure — so every endpoint returns the same field names.

## 8. The booking workflow — `bookingController.js`, `paymentController.js`

```
pending_payment ──demo payment──▶ requested ──partner confirms──▶ confirmed ──date passes──▶ completed ──▶ review
      │                              │                               │
      └─traveller cancels─▶ cancelled └─partner rejects─▶ rejected    └─traveller asks─▶ cancellation_requested ─▶ cancelled / confirmed
```

1. **Create** (`POST /bookings`): maintenance mode → 503; package must be published; departure open and not past; traveller
   count within group size and seats left; one traveller detail per person; contact valid; policy accepted; `idempotencyKey`
   unused (stops double-click duplicates); no other active booking for that departure (409 with `existingId`). Price and total
   come from the database. A readable reference like `VYR-27K4-9QXT` is generated with `crypto.randomInt` and checked for uniqueness.
   **No seats are taken yet** — an unpaid booking holds nothing.
2. **Demo payment** (`POST /payments/mock`): `failure` → 402 and nothing changes. `success` runs three steps, each one atomic:
   - **Claim** the booking: one `findOneAndUpdate` sets `paymentLockedAt`, but only if the booking is still `pending_payment`
     and not already locked. If the same booking is paid twice at the same moment (two tabs, a double request), only one
     request gets the claim; the other gets 409. Without this, both could reserve seats.
   - **Reserve** the seats with one atomic conditional update (below).
   - **Complete**: one update moves the booking to `requested` only if it still holds the lock. If anything fails after the
     seats were reserved, the seats are given back (`$inc` with a negative number) and the lock removed (**rollback**).

   The seat update:
   ```js
   Package.updateOne(
     { _id, departures: { $elemMatch: { _id: depId, isOpen: true, seatsTotal: N, seatsBooked: { $lte: N - count } } } },
     { $inc: { 'departures.$.seatsBooked': count } },
   )
   ```
   MongoDB checks the condition and applies the `$inc` as one operation on one document. If two travellers pay for the last
   seat at the same moment, the first update succeeds and the second no longer matches (`modifiedCount === 0`) → 409.
   Reading the seats, checking in JavaScript and then saving would allow both to succeed (a **race condition**).
3. **Partner** confirms, or rejects with a reason (seats released, demo refund 100%), and decides cancellation requests
   (refund % from the package's `cancellationTiers` at the time of the request).
4. **Admin** may change status only along `ADMIN_TRANSITIONS` (`utils/constants.js`), with an audit note; invalid moves → 409.
5. Every step writes `statusHistory`, sends in-app **notifications** and adds an **activity** line.

Payment is **MOCK only**: no card, CVV or bank data exists anywhere in the API or database.

## 9. Reviews and ratings

Only the traveller of a **completed** booking can review it, once (unique index on `booking` + a 409 check). Reviews start
`pending`; when an admin approves or hides one, `utils/ratings.js` runs an aggregation (`$match` approved → `$group` with
`$avg` and `$sum`) and stores the new `rating` and `reviewCount` on the package.

## 10. Aggregations for dashboards — `controllers/statsController.js`

`$match` (filter) → `$group` (count / sum per key) → `$lookup` (join another collection) → `$sort` / `$limit`. Used for
bookings per status, bookings and mock revenue for the last 6 months (`$dateToString` to group by month), top destinations
(booking → package → destination via two `$lookup`s), and revenue per package for partners.

## 11. Security checklist (what to say)

- Passwords: bcrypt hashes only; never returned (`select: false` + `toJSON` transform).
- Secrets in `server/.env`, ignored by Git; `.env.example` lists names only.
- Least privilege: the app's database user (`voyara_app`) can only read and write the `voyara` database; it cannot change
  Atlas settings, users or other databases. `GET /api/admin/system` and `npm run db:check` show its roles without the password.
- In production the app trusts one proxy hop (`app.set('trust proxy', 1)`), so the rate limiter sees each visitor's real IP
  behind Render's proxy.
- JWT verified on every protected request; suspended users blocked immediately.
- Role checks with `authorize`, ownership in every query, 404 for other users' data.
- Server-side validation for every write; owner, price and status never trusted from the body.
- CORS limited to the React origin; JSON body size limited; sign-in rate-limited.
- Seat reservation is atomic; bookings are idempotent.
- Errors never leak stack traces in production.

---

## Likely viva questions

**Q: What is the MERN stack and where is each part in your project?**
MongoDB Atlas stores the data; Express (in `server/app.js` and `routes/`) handles HTTP; React (in `client/`) is the UI;
Node.js runs the server. Mongoose sits between Express and MongoDB to give schemas and validation.

**Q: Walk me through what happens when a traveller clicks "Create trip".**
React calls `createTrip()` in `client/src/services/tripService.js` → Axios sends `POST /api/trips` with the JWT →
`routes/tripRoutes.js` runs `protect` and `authorize('traveller')` → `createTrip` in `tripController.js` validates the fields,
looks up the destination by slug, saves a `Trip` with `traveller: req.user._id` → the presenter adds `destinationInfo`, `days`
etc. → `201 { data: trip }` → React shows the new trip.

**Q: Why hash passwords instead of encrypting them?**
Encryption can be reversed with the key; if the key leaks, every password leaks. A hash is one-way: the server only needs to
check that a typed password produces the same hash. bcrypt adds a salt and is deliberately slow.

**Q: Where is the JWT stored and what is in it?**
In the browser's `localStorage` (`voyara_token`). The payload holds only the user id and role plus issue/expiry times; it is
signed with `JWT_SECRET`, not encrypted, so it must never contain secrets.

**Q: What is the difference between 401 and 403?**
401: we don't know who you are (no/invalid/expired token, wrong password). 403: we know who you are but your role may not do
this (a traveller calling `/api/admin/stats`).

**Q: Why do you return 404 instead of 403 for another user's booking?**
So the API does not confirm that the id exists. To the requester, someone else's booking simply isn't there.

**Q: How do you stop two people booking the last seat?**
Unpaid bookings hold no seats. Seats are taken during payment with one conditional `$inc` that only matches while enough seats
are free; MongoDB applies it atomically to the package document, so only one of two simultaneous payments can succeed. Tested
in `docs/TEST_REPORT.md` with two payments sent at the same moment.

**Q: What if the same traveller pays for the same booking twice at once?**
The first request "claims" the booking with an atomic update that only matches while it is unpaid and unlocked
(`paymentLockedAt`). The second request no longer matches and gets 409, so seats are reserved once. If something fails after
the seats were taken, they are given back. Tested with two simultaneous payment requests (`tests/api.test.js`).

**Q: If someone steals a token, can you stop it?**
Yes: change the password. Every token issued before `passwordChangedAt` is rejected by `protect`. Tokens also expire after 7 days.

**Q: What is NoSQL injection and how do you prevent it?**
Sending a JSON object like `{"$ne": null}` where the server expects a value, so it becomes a query operator. VOYARA turns text
fields into strings (`text()`), checks ids with `isValidObjectId`, and Express 5's query parser cannot build `$` operators
from the URL.

**Q: Why are departures embedded but itinerary items in their own collection?**
Departures belong to exactly one package, are few, and are always shown with it. Itinerary items are many, edited and
reordered individually, and listing them per day is a simple indexed query `{ trip, day, order }`.

**Q: What does `populate()` do?**
Replaces a stored ObjectId with fields from the referenced document at read time, e.g. a package's `partner` id becomes
`{ name, partnerProfile }`.

**Q: How does pagination work?**
`?page=2&limit=10` → `skip = (page − 1) × limit`; the controller runs `find().skip().limit()` and `countDocuments()` in
parallel and returns `{ data, page, limit, total, totalPages }`.

**Q: How do you validate input?**
Twice: the React form checks for quick feedback, and the server checks again because anyone can call the API directly with
Postman. Server validation errors use the same field names so React can show them under each input; Mongoose schema rules are
the last line of defence.

**Q: What is CORS?**
A browser rule: a page from one origin (`localhost:5173`) may only read responses from another origin (`localhost:5000`) if
that server allows it. `cors({ origin: CLIENT_URL })` allows only our React app.

**Q: What is middleware? Give two examples you use.**
A function that runs before the controller and can stop or modify the request: `protect` (JWT check) and `authorize` (role
check). `express.json()` and the error handler are middleware too.

**Q: How are errors handled?**
Controllers `throw httpError(status, message, errors)`. Express 5 forwards thrown errors from async functions to
`errorHandler`, which also translates Mongoose errors (validation → 400, bad id → 404, duplicate → 409) and always answers
`{ message, errors? }`.

**Q: Is the payment real?**
No. `POST /api/payments/mock` only accepts `success` or `failure`. It never receives card data; the UI and receipts label it
"demo payment". This is deliberate for an academic project.

**Q: How is it deployed?**
API on Render (`render.yaml`: root `server`, `npm install`, `npm start`, health check `/api/health`; `MONGODB_URI` and
`CLIENT_URL` set in the dashboard, `JWT_SECRET` generated by Render), React on Vercel (root `client`, `VITE_API_URL` pointing at
Render, `vercel.json` rewrites every path to `index.html` so deep links work), database on Atlas with Render allowed in Network
Access. Live: https://voyara-dun.vercel.app (website) and https://voyara-api-28ni.onrender.com/api (API). Every push to `main`
redeploys both. The free Render plan sleeps after inactivity, so the first request can take up to a minute.

**Q: What would you improve next?**
Real email (Nodemailer/SendGrid) for password reset and notifications, image upload to cloud storage, automated tests with
Jest + Supertest, refresh tokens or httpOnly cookies instead of `localStorage`, and a scheduled job to complete past bookings.
