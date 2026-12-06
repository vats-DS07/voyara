# Voyara — Database Design (MongoDB)

> This document describes the collections, fields, relationships, validation and indexes.
> They are implemented as Mongoose models in **`server/models/`** (one file per collection, named in the table below).
> The JSON shapes the API returns (including computed fields) are in `FRONTEND_INTEGRATION.md`.

---

## 1. Overview

| Collection | Purpose | Owned by |
|---|---|---|
| `users` | Every account: travellers, partners, admins | The user themselves (admin can manage) |
| `destinations` | Curated places travellers can explore | Admin |
| `packages` | Ready-made trips sold by partners, with departures | The partner who created it |
| `trips` | A traveller's own trip plan | The traveller |
| `itineraryitems` | One activity on one day of a trip | The traveller (through the trip) |
| `bookings` | A traveller's request to join a package departure | Traveller (requester) + partner (package owner) |
| `reviews` | Rating + text for a completed booking | The traveller who wrote it |
| `saveditems` | Saved destinations and packages | The traveller |
| `notifications` | In-app messages (booking confirmed, etc.) | The recipient |
| `expenses` | Money spent during a trip | The traveller (through the trip) |

### Relationship map

```
User (traveller) ──< Trip ──< ItineraryItem
      │              │
      │              └──< Expense
      ├──< Booking >── Package >── User (partner)
      │       │           │
      │       └── Review ─┘        Package >── Destination
      ├──< SavedItem  (→ Destination or Package)
      └──< Notification
```

`──<` means "one to many". `>──` means "many to one".

---

## 2. Conventions used in every collection

- `_id`: ObjectId, created by MongoDB.
- `createdAt`, `updatedAt`: Date, added by the Mongoose **timestamps** option.
- Money is stored as a **Number in whole rupees** (₹164000, not 1640.00). Never store a currency-formatted string.
- **Calendar dates** (trip start/end, departure dates, booking `departureDate`, expense `date`) are stored as **strings in
  `YYYY-MM-DD` format**, validated with a regular expression. A calendar day has no time zone, so storing it as text avoids the
  classic "one day earlier in India" bug, and strings in this format still sort and compare correctly (`'2027-04-18' < '2027-05-01'`).
- **Moments in time** (`createdAt`, `paidAt`, `requestedAt`, notification and activity times) are stored as `Date`.
- Slugs (`santorini-caldera-escape`) are lowercase, hyphenated, unique, and used in URLs.
- References use `ObjectId` with a `ref` to the related model so you can `populate()`.

---

## 3. Collections

### 3.1 User

**Purpose:** authentication, role and profile for all three roles.

| Field | Type | Required | Validation / notes |
|---|---|---|---|
| `name` | String | yes | trimmed, 2–80 chars |
| `email` | String | yes | **unique**, lowercase, trimmed, valid email format |
| `password` | String | yes | **bcrypt hash**, never the plain password. Exclude from queries by default (`select: false`). Plain password rule before hashing: min 8 chars, at least one letter and one number |
| `role` | String (enum) | yes | `traveller`, `partner`, `admin`. Default `traveller`. Public registration may only create `traveller` or `partner` |
| `status` | String (enum) | yes | `active`, `suspended`. Default `active`. Suspended users cannot log in |
| `phone` | String | no | |
| `avatarUrl` | String | no | |
| `interests` | [String] | no | category ids (`beaches`, `mountains`…) used for rule-based recommendations |
| `savedTravellers` | [Object] | no | travellers only: `{ _id, fullName (2–80), age (0–120) }`, offered at checkout; no duplicate names |
| `partnerProfile` | Object | partners only | `{ businessName, city, description, website, since (Number), verified (Boolean, default false) }` |
| `passwordResetToken` | String | no | store a **hash** of the token, not the token itself |
| `passwordResetExpires` | Date | no | e.g. now + 30 minutes |
| `lastLoginAt` | Date | no | |
| `passwordChangedAt` | Date | no | `select: false`; set when the password changes; JWTs issued earlier are rejected |

**Indexes:** `{ email: 1 }` unique · `{ role: 1, status: 1 }` for admin lists.
**Ownership:** a user reads/updates only their own profile; admin can list, suspend and change roles.

---

### 3.2 Destination

**Purpose:** catalogue of places. Created and edited by admins only.

| Field | Type | Required | Validation / notes |
|---|---|---|---|
| `name` | String | yes | 2–80 chars |
| `slug` | String | yes | **unique**, generated from name |
| `country` | String | yes | |
| `continent` | String (enum) | yes | `Africa`, `Asia`, `Europe`, `North America`, `Oceania`, `South America` |
| `categories` | [String] | yes | at least 1; each one of `beaches`, `mountains`, `heritage`, `wellness`, `adventure`, `romance` |
| `tagline` | String | yes | max 120 chars |
| `description` | String | yes | 50–2000 chars |
| `highlights` | [String] | no | max 10 |
| `bestSeason` | String | yes | human-readable, e.g. "April to October" |
| `bestMonths` | [Number] | yes | each 1–12; used by the "When" search filter |
| `idealDuration` | String | no | e.g. "4–5 days" |
| `startingPrice` | Number | no | ≥ 0. Can be recalculated from the cheapest published package |
| `images` | [String] | yes | at least 1 URL; first image is the cover |
| `coordinates` | Object | yes | `{ lat: Number (−90…90), lng: Number (−180…180) }` — used by the map |
| `language`, `currency` | String | no | display facts |
| `featured` | Boolean | no | default false; shown on the landing page |
| *(rating)* | — | — | **not stored**: calculated when requested from the approved-review ratings of its published packages, together with `startingPrice` (cheapest published package) and `packageCount` |
| `isActive` | Boolean | no | default true; inactive destinations are hidden from the public |

**Indexes:** `{ slug: 1 }` unique · `{ categories: 1 }` · `{ continent: 1 }` · `{ featured: 1 }` ·
text index on `{ name, country, tagline }` for search.

---

### 3.3 Package

**Purpose:** a trip a partner sells. Contains its own **departures** (embedded), because departures only ever belong to one package.

| Field | Type | Required | Validation / notes |
|---|---|---|---|
| `title` | String | yes | 3–100 chars |
| `slug` | String | yes | **unique** |
| `destination` | ObjectId → Destination | yes | must reference an active destination. **API contract:** requests send `destinationSlug`; responses must include `destinationSlug` and a populated `destination` object (see FRONTEND_INTEGRATION §3) |
| `partner` | ObjectId → User | yes | set **from the logged-in partner on the server**, never from the request body |
| `category` | String (enum) | yes | same list as destination categories |
| `summary` | String | yes | 20–300 chars |
| `durationDays` | Number | yes | integer 1–30. Nights = `durationDays − 1` |
| `pricePerPerson` | Number | yes | integer ≥ 1000 |
| `maxGroupSize` | Number | yes | integer 1–50 |
| `inclusions` | [String] | yes | at least 1 |
| `exclusions` | [String] | no | |
| `itinerary` | [Object] | yes | `{ day: Number, title: String, description: String }`; one entry per day, `day` 1…durationDays |
| `departures` | [Object] | yes | see below; at least 1 to publish |
| `cancellationPolicy` | String | yes | shown next to the booking button (generated from the tiers below) |
| `cancellationTiers` | [Object] | yes | `[{ daysBefore: 30, refundPercent: 100 }, { daysBefore: 14, refundPercent: 50 }]` — first tier's days must be greater than the second's; used to calculate refunds |
| `images` | [String] | yes | 1–8 URLs |
| `status` | String (enum) | yes | `draft` → `pending_review` → `published` / `rejected`, or `archived`. Default `draft` |
| `moderationNote` | String | no | admin's reason when rejecting |
| `featured` | Boolean | no | admin-only |
| `rating` | Number | no | 0–5, computed from approved reviews |
| `reviewCount` | Number | no | computed |

**Departure sub-document**

| Field | Type | Validation |
|---|---|---|
| `_id` | ObjectId | automatic — bookings reference it. **Also expose it as `id`** in JSON (the UI reads `departure.id`) |
| `startDate` | String `YYYY-MM-DD` | must be after today when created |
| `seatsTotal` | Number | integer 1–`maxGroupSize` |
| `seatsBooked` | Number | integer ≥ 0, **never greater than `seatsTotal`**. Only the server changes it |
| `isOpen` | Boolean | partner can close a departure without deleting it |

**Indexes:** `{ slug: 1 }` unique · `{ partner: 1, status: 1 }` (partner dashboard) · `{ destination: 1, status: 1 }` ·
`{ status: 1, featured: 1 }` · `{ pricePerPerson: 1 }`.

**Ownership:** only the owning partner can edit; only admin can publish/reject/feature. Public endpoints return `published` only.
**Important rule:** `seatsBooked` must be changed with a **single conditional atomic update** (only increment if
`seatsBooked + travellers ≤ seatsTotal`). Reading the value, checking it in JavaScript and then saving creates a race condition
where two travellers can take the last seat.

---

### 3.4 Trip

**Purpose:** a traveller's own plan, independent of any booking.

| Field | Type | Required | Validation / notes |
|---|---|---|---|
| `traveller` | ObjectId → User | yes | from the JWT |
| `title` | String | yes | 3–100 chars |
| `destination` | ObjectId → Destination | yes | **API contract:** requests send the destination **slug**; responses return `destination` as the slug plus `destinationInfo` (FRONTEND_INTEGRATION §3) |
| `startDate` | String `YYYY-MM-DD` | yes | |
| `endDate` | Date | yes | **must be ≥ startDate**; trip length max 60 days |
| `travellers` | Number | yes | integer 1–20 |
| `budget` | Number | no | ≥ 0 |
| `notes` | String | no | max 2000 |
| `status` | String (enum) | yes | `planning`, `booked`, `completed`, `cancelled`. Default `planning` |
| `coverImage` | String | no | defaults to destination cover |
| `booking` | ObjectId → Booking | no | link if the trip was booked through a package |

**Indexes:** `{ traveller: 1, startDate: 1 }`.
**Ownership:** every query must filter by `traveller: req.user._id`.

---

### 3.5 ItineraryItem

**Purpose:** one activity on one day of a trip. A separate collection (not embedded) because the itinerary builder
adds, edits, deletes and reorders items individually.

| Field | Type | Required | Validation / notes |
|---|---|---|---|
| `trip` | ObjectId → Trip | yes | the trip must belong to the requester |
| `day` | Number | yes | integer 1…(trip length in days) |
| `order` | Number | yes | position within the day, 0-based; used for drag/reorder |
| `title` | String | yes | 2–100 chars |
| `type` | String (enum) | no | `activity`, `food`, `stay`, `transport`, `sightseeing`, `other` |
| `location` | Object | no | `{ name: String, address: String, lat: Number, lng: Number }` — lat/lng power the itinerary map |
| `startTime` | String | no | `HH:mm`, 24-hour |
| `durationMinutes` | Number | no | 0–1440 |
| `estimatedCost` | Number | no | ≥ 0; feeds the budget calculator |
| `notes` | String | no | max 1000 |

**Indexes:** `{ trip: 1, day: 1, order: 1 }`.
**Reorder rule:** accept the full ordered list of ids for one day and rewrite `order` for each (bulk write), so orders never collide.
**Cascade:** deleting a trip deletes its itinerary items and expenses.

---

### 3.6 Booking

**Purpose:** a traveller's request to join one departure of one package.

| Field | Type | Required | Validation / notes |
|---|---|---|---|
| `reference` | String | yes | **unique**, human-readable, e.g. `VYR-27K4-9QXT`. Generated on the server; retry on collision |
| `traveller` | ObjectId → User | yes | from the JWT |
| `package` | ObjectId → Package | yes | must be `published` |
| `partner` | ObjectId → User | yes | copied from the package — makes partner queries simple |
| `departureId` | ObjectId | yes | must exist in `package.departures` and be open and in the future |
| `departureDate` | String `YYYY-MM-DD` | yes | copied from the departure (snapshot) |
| `travellersCount` | Number | yes | integer 1…min(seats left, maxGroupSize) |
| `travellerDetails` | [Object] | yes | one per traveller: `{ fullName, age (0–120), gender? }`; length must equal `travellersCount` |
| `contact` | Object | yes | `{ email, phone }` |
| `pricePerPerson` | Number | yes | **snapshot taken on the server** from the package at booking time |
| `totalAmount` | Number | yes | **calculated on the server** = pricePerPerson × travellersCount. Never trust a total sent by the browser |
| `status` | String (enum) | yes | see status machine below |
| `payment` | Object | no | `{ status: 'unpaid' \| 'paid' \| 'refunded' \| 'partially_refunded', method: 'MOCK', transactionId: String, paidAt: Date, refundAmount: Number }` |
| `cancellation` | Object | no | `{ requestedAt, reason, refundPercent, decidedAt }` |
| `partnerNote` | String | no | reason when rejecting |
| `statusHistory` | [Object] | no | `{ status, at: Date, by: ObjectId }` — powers activity history |
| `idempotencyKey` | String | no | sent by the client per booking attempt; prevents duplicate submissions |
| `paymentLockedAt` | Date | no | set only while a demo payment is in progress; stops two simultaneous payments of the same booking (cleared afterwards; a lock older than 60 s counts as abandoned) |

**Status machine**

```
pending_payment ──(mock payment)──> requested ──(partner)──> confirmed ──(date passes)──> completed
      │                                  │                       │
      └──(traveller cancels/expires)     └──(partner)──> rejected└──(traveller)──> cancellation_requested ──> cancelled
           ──> cancelled                    (refund 100%)                                  (refund per policy)
```

- Seats are reserved (atomic `$inc` on `seatsBooked`) when the booking moves to `requested`, and released on `rejected` or `cancelled`.
- Allowed transitions must be checked on the server; anything else returns **409 Conflict**.
- Only `confirmed` bookings whose departure date has passed can become `completed`; only `completed` bookings can be reviewed.

**Indexes:** `{ reference: 1 }` unique · `{ traveller: 1, createdAt: -1 }` · `{ partner: 1, status: 1 }` · `{ package: 1, departureId: 1 }` ·
`{ traveller: 1, idempotencyKey: 1 }` unique, sparse (duplicate request prevention).

---

### 3.7 Review

| Field | Type | Required | Validation / notes |
|---|---|---|---|
| `booking` | ObjectId → Booking | yes | **unique** — one review per booking; booking must be `completed` and belong to the author |
| `traveller` | ObjectId → User | yes | from the JWT |
| `package` | ObjectId → Package | yes | copied from the booking |
| `rating` | Number | yes | integer 1–5 |
| `title` | String | no | max 80 |
| `comment` | String | yes | 20–1000 chars |
| `status` | String (enum) | yes | `pending`, `approved`, `hidden`. Default `pending`; admin moderates |
| `partnerReply` | String | no | max 500 |

**Indexes:** `{ booking: 1 }` unique · `{ package: 1, status: 1, createdAt: -1 }`.
**After approve/hide:** recalculate `package.rating` and `package.reviewCount` with an aggregation.

---

### 3.8 SavedItem

| Field | Type | Required | Notes |
|---|---|---|---|
| `user` | ObjectId → User | yes | |
| `itemType` | String (enum) | yes | `destination`, `package` |
| `item` | ObjectId | yes | use Mongoose `refPath: 'itemModel'` with `itemModel` = `Destination` or `Package` |

**Indexes:** `{ user: 1, itemType: 1, item: 1 }` **unique** — saving twice is impossible.

---

### 3.9 Notification

| Field | Type | Required | Notes |
|---|---|---|---|
| `recipient` | ObjectId → User | yes | |
| `type` | String (enum) | yes | `booking_requested`, `booking_confirmed`, `booking_rejected`, `cancellation_requested`, `booking_cancelled`, `review_received`, `package_approved`, `package_rejected`, `system` |
| `title` | String | yes | |
| `message` | String | yes | |
| `link` | String | no | app path, e.g. `/traveller/bookings/<id>` |
| `isRead` | Boolean | yes | default false |

**Indexes:** `{ recipient: 1, isRead: 1, createdAt: -1 }`. Optional TTL index to delete notifications after 90 days.

---

### 3.10 Expense

| Field | Type | Required | Validation / notes |
|---|---|---|---|
| `trip` | ObjectId → Trip | yes | trip must belong to the requester |
| `traveller` | ObjectId → User | yes | from the JWT (makes ownership checks one query) |
| `title` | String | yes | 2–80 chars |
| `category` | String (enum) | yes | `stay`, `transport`, `food`, `activities`, `shopping`, `other` |
| `amount` | Number | yes | > 0 |
| `date` | String `YYYY-MM-DD` | yes | the UI warns when it falls outside the trip dates |
| `notes` | String | no | |

**Indexes:** `{ trip: 1, date: 1 }`.
**Budget view:** an aggregation that groups by `category` and sums `amount`, compared with `trip.budget`.

---

### 3.11 Supporting collections

| Collection | Fields | Notes |
|---|---|---|
| `messages` | `name, email, topic, message, createdAt` | From the contact form (`models/Message.js`) |
| `subscribers` | `email` (unique) | Newsletter sign-ups (`models/Subscriber.js`) |
| `settings` | `platformName, supportEmail, maintenanceMode (Boolean), allowPartnerSignups (Boolean)` | A single document |
| `activities` | `user → User, text, link, at` | Activity history shown on dashboards; index `{ user: 1, at: -1 }` |

## 4. Ownership rules (summary)

| Resource | Traveller | Partner | Admin |
|---|---|---|---|
| Own profile | read/update | read/update | read/update any |
| Destinations | read | read | full CRUD |
| Packages | read published | CRUD **own** only; submit for review | read all, publish/reject/feature/archive |
| Trips, itinerary, expenses | CRUD **own** | — | read (support) |
| Bookings | create; read/cancel **own** | read/confirm/reject bookings **on own packages** | read all, change status |
| Reviews | create for **own completed** bookings | read & reply on own packages | moderate |
| Saved items, notifications | **own** | **own** | **own** |

The rule of thumb: **never take an owner id from the request body.** Always use `req.user._id` from the verified JWT,
and include it in the database query (`Trip.findOne({ _id, traveller: req.user._id })`). If nothing is found, return 404 —
not 403 — so other users' ids are not revealed.

## 5. Seed data

`server/seed/seed.js` loads `server/seed/demoData.json` (fictional data): 10 users (4 travellers incl. one suspended,
5 partners, 1 admin), 14 destinations, 12 packages (10 published, 1 pending review, 1 draft), 20 bookings in every status,
13 approved reviews, 3 trips with itinerary items and expenses, saved items and notifications. The traveller and partner
demo accounts use the password `Voyara@123`; the admin account's sign-in details are shared with examiners privately. All
passwords are stored as bcrypt hashes. The JSON uses short labels (`k01`, `u-traveller`); the script turns each into a
real ObjectId and keeps the references consistent, then recalculates package ratings.

- `npm run seed` — loads the data only if the database is empty.
- `npm run seed:reset` — deletes all VOYARA collections first.

## 6. Model files

| Collection | Model file |
|---|---|
| users | `models/User.js` (bcrypt pre-save hook, `matchPassword()`, password `select: false`) |
| destinations | `models/Destination.js` |
| packages (+ embedded departures) | `models/Package.js` |
| trips | `models/Trip.js` |
| itineraryitems | `models/ItineraryItem.js` |
| expenses | `models/Expense.js` |
| bookings | `models/Booking.js` (`setStatus()` records `statusHistory`) |
| reviews | `models/Review.js` |
| saveditems | `models/SavedItem.js` |
| notifications | `models/Notification.js` |
| activities | `models/Activity.js` |
| messages, settings, subscribers | `models/Message.js`, `models/Settings.js` (single document), `models/Subscriber.js` |
