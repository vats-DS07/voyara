# Voyara — User Journeys

Each journey lists the screens in order and the API calls behind them. All screens are built and connected to the API;
results are in `TEST_REPORT.md`. Use these journeys as the script for the live demonstration.

## Traveller

**Register → Login → Explore destination → Create trip → Build itinerary → Select package → Request booking → Mock payment → View booking**

| # | Screen | What the traveller does | API |
|---|---|---|---|
| 1 | Register | Picks "Traveller", enters name, email, password | `POST /auth/register` |
| 2 | Login | Signs in; returns to the page they came from | `POST /auth/login` |
| 3 | Landing → search | Types "Kyo", picks Kyoto from suggestions, or filters by month | `GET /destinations/suggest`, `GET /destinations` |
| 4 | Destination details | Reads best months, saves the destination, clicks **Plan a trip here** | `GET /destinations/:slug`, `POST /saved` |
| 5 | Create trip | Sets dates, travellers, budget | `POST /trips` |
| 6 | Itinerary builder | Adds activities per day with time, place, cost and notes; reorders them | `POST/PATCH/PUT /trips/:id/items…` |
| 7 | Package details | Chooses a departure and traveller count; sees total and cancellation policy; clicks **Request booking** | `GET /packages/:slug` |
| 8 | Checkout | Enters each traveller's name and age and contact details | `POST /bookings` |
| 9 | Demo payment | Clicks **Pay (demo)** on a screen labelled "Demo payment — no money is taken" | `POST /payments/mock` |
| 10 | Confirmation | Sees booking reference `VYR-…`, status "Awaiting partner", downloadable receipt | `GET /bookings/:id` |
| 11 | My bookings | Tracks status; requests cancellation if eligible | `GET /bookings/mine`, `POST /bookings/:id/cancel-request` |
| 12 | Reviews | After the trip is completed, rates it | `POST /reviews` |

## Travel partner

**Login → Create package → Submit for review → (admin publishes) → Receive booking request → Confirm → Manage availability**

| # | Screen | Action | API |
|---|---|---|---|
| 1 | Register as partner / Login | | `POST /auth/register` with `role: partner` |
| 2 | Partner overview | Sees pending requests, upcoming departures, demo revenue | `GET /partner/stats` |
| 3 | Create package | Title, destination, price, inclusions, day-by-day plan, photos | `POST /partner/packages` |
| 4 | Availability | Adds departures with seat counts; closes a departure | `POST/PATCH /partner/packages/:id/departures` |
| 5 | Submit | Sends to admin review | `POST /partner/packages/:id/submit` |
| 6 | Booking requests | Opens a request, confirms or rejects with a note | `PATCH /partner/bookings/:id/confirm` · `/reject` |
| 7 | Reviews & analytics | Replies to reviews; views charts | `PATCH /partner/reviews/:id/reply`, `GET /partner/stats` |

## Admin

**Login → Dashboard → Manage users → Manage destinations → Moderate packages → Manage bookings → Moderate reviews**

| # | Screen | Action | API |
|---|---|---|---|
| 1 | Login | Uses the seeded admin account | `POST /auth/login` |
| 2 | Platform overview | Totals and charts | `GET /admin/stats` |
| 3 | Users | Search, suspend, verify partners | `GET /admin/users`, `PATCH /admin/users/:id/status` |
| 4 | Destinations | Add, edit, deactivate | `POST/PATCH /destinations` |
| 5 | Packages | Review queue, publish or reject with reason, feature | `PATCH /admin/packages/:id/status` |
| 6 | Bookings | Filter and inspect all bookings | `GET /admin/bookings` |
| 7 | Reviews | Approve or hide | `PATCH /admin/reviews/:id/status` |

## Failure paths to test

- Wrong password → "Email or password is incorrect." (no hint which one was wrong) (preview mode)
- Registering an existing email → 409 with a link to sign in (preview mode)
- Requesting a booking while signed out → redirected to sign in and back
- Partner or admin clicking **Request booking** → "Only traveller accounts can request bookings."
- Choosing more travellers than seats left → the + button stops at the limit; the server must also reject it (409)
- Two travellers paying for the last seat at the same moment → one gets 409 (atomic seat update)
- Traveller opening another traveller's booking URL → 404
- Partner confirming a booking on someone else's package → 404
- Reviewing a booking that is not completed → 409
