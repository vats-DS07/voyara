# VOYARA

**Plan beautifully. Travel freely.**

Voyara is a travel planning and booking platform built with the MERN stack as an academic project. Travellers discover
destinations, plan trips day by day and request bookings on partner packages; travel partners publish and manage packages;
administrators moderate the platform.

> Voyara is a demonstration project. It does not sell real airline or hotel reservations, payment is a clearly labelled
> **demo payment**, and no card details are ever collected.

## Problem statement

Planning a trip usually means juggling several places at once: inspiration on one site, a day plan in a notes app, package
offers from different agencies, and booking confirmations in email. Travellers lose track of what is planned and what is
actually booked, and small travel partners have no simple way to publish packages, manage seats and answer requests.

## Objectives

1. Let travellers discover destinations and packages with search and filters, including the best time to visit.
2. Let travellers plan a trip with dates, travellers and a day-wise itinerary they can edit and reorder.
3. Provide a complete booking workflow: request, availability check, booking reference, simulated payment, partner
   confirmation, cancellation and review after the trip.
4. Give travel partners and administrators their own dashboards to manage packages, bookings, users, reviews and reports.
5. Keep all data in MongoDB behind a secure REST API with JWT sign-in, bcrypt passwords and role and ownership checks.

## Current status

Full-stack: the React frontend talks to the Express + MongoDB Atlas API in `server/`, with real registration, bcrypt-hashed
passwords, JWT sign-in, server-side role and ownership checks, and all data stored in MongoDB. The API connects with a
database user that can only read and write the `voyara` database.

**Live:** website https://voyara-dun.vercel.app · API https://voyara-api-28ni.onrender.com/api/health
(Render free plan: the first request after a quiet period can take up to a minute while the API wakes up.)
Test results: [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md). Status and limits: [`PROJECT_STATUS.md`](PROJECT_STATUS.md).
Handbook checklist: [`docs/HANDBOOK_COMPLIANCE.md`](docs/HANDBOOK_COMPLIANCE.md).

## Features

**Public website:** landing page with boarding-pass search and suggestions · destination catalogue (search, category, region,
month, sort, pagination) · destination details with best-months chart · package catalogue with filters · package details with
day-by-day plan, live departures, price calculation and traveller reviews · about · contact · sign in · registration (traveller or
partner) · forgot and reset password · custom 404.

**Traveller:** overview with next-trip countdown, stats, rule-based recommendations and activity history · trips · trip planner
(destination, dates, travellers, budget) · day-wise itinerary builder (add, edit, move between days, reorder, delete) · trip map
(Leaflet) · itinerary PDF · budget and expense tracker · saved destinations and packages · bookings · checkout with saved
travellers · **clearly labelled mock payment** · booking status timeline · receipt PDF · cancellation requests with policy-based
refund · turn a booking into a trip plan · payment history · reviews · notifications · profile, interests, saved travellers, password.

**Travel partner:** overview · package create/edit/submit/archive · availability (departures, seats, open/close) · booking requests
(confirm, reject with reason, cancellation decisions) · reviews with replies · analytics charts · notifications · business profile.

**Admin:** platform overview · users and partners (suspend, reactivate, verify) · destinations (add, edit, hide, delete) ·
package moderation (publish, request changes, feature, archive) · all bookings (status changes with audit note, complete past
trips) · review moderation · reports with CSV export · platform settings (pause bookings, partner sign-ups) · own account
(name, phone, password). (The "reset demo data" button appears only in the optional browser-only preview mode, `VITE_USE_MOCK=true`; it never touches MongoDB.)

**Everywhere:** toasts, confirmation dialogs, loading, empty and error states, pagination, filters, notification bell, responsive
layouts from 360 px phones to desktop.

## Technology

| Layer | Stack |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Axios, Lucide icons, Recharts, Context API, Leaflet (maps), jsPDF (PDFs) |
| Backend | Node.js 20.19+, Express 5, MongoDB Atlas, Mongoose 9, JSON Web Tokens, bcryptjs, express-rate-limit, helmet, dotenv, CORS |
| Tools | VS Code, Git, GitHub, Postman |
| Deployment | Vercel (client), Render (API) |

## Architecture

```
Browser ── React app (client/, Vercel)
              pages → services/*.js → Axios (adds "Authorization: Bearer <JWT>")
                                 │  HTTPS, JSON
                                 ▼
           Express API (server/, Render)
              app.js → routes/*.js → middleware (protect, authorize, rate limits) → controllers/*.js
                                 │  Mongoose models (server/models/)
                                 ▼
           MongoDB Atlas (database "voyara", app user with readWrite on that database only)
```

React never talks to the database directly. Every request goes through the API, which checks the token, the role and who
owns the record before it reads or writes anything.

## Folder structure

```
VOYARA/
├── client/                  React + Vite frontend
│   ├── public/              favicon
│   └── src/
│       ├── components/
│       │   ├── cards/       DestinationCard, PackageCard
│       │   ├── dashboard/   kit (tables, stat cards, badges, tabs, states), Charts
│       │   ├── home/        SearchTicket (hero search)
│       │   ├── layout/      Navbar, Footer, PublicLayout, AuthLayout, DashboardLayout, RequireRole
│       │   ├── trips/       ItineraryBuilder, ExpenseManager, TripMap
│       │   └── ui/          Button, Modal, form controls, PhotoPicker, Pagination, …
│       ├── context/         Auth, Toast, Saved, Confirm
│       ├── data/            seed content (destinations, packages, photo library)
│       ├── hooks/           useResource (data loading), useForm
│       ├── lib/             formatting, PDF generation, redirects
│       ├── pages/           public/, traveller/, partner/, admin/, shared/
│       ├── services/        one file per area — calls the API (and keeps an optional browser-only preview branch)
│       ├── store/           optional PREVIEW-MODE demo store (only used when VITE_USE_MOCK=true)
│       └── index.css        design tokens (colours, type, radii, shadows)
├── server/                  Express + MongoDB API (see server/README.md)
│   ├── config/ controllers/ middleware/ models/ routes/ utils/
│   ├── seed/                demo data + seed script
│   ├── scripts/             setup-env.js (prepares server/.env), check-db.js (checks the database user)
│   └── tests/               api.test.js (end-to-end API checks)
├── docs/
│   ├── DATABASE_DESIGN.md
│   ├── API_SPECIFICATION.md
│   ├── USER_JOURNEYS.md
│   ├── ROADMAP.md
│   ├── HANDBOOK_COMPLIANCE.md
│   ├── TEST_REPORT.md
│   ├── FRONTEND_INTEGRATION.md   what the UI sends and expects back
│   ├── BACKEND_ROADMAP.md        module order and dependencies
│   ├── VIVA_GUIDE.md             backend concepts explained + likely viva questions
│   ├── DEPLOYMENT.md             GitHub, Render and Vercel steps
│   ├── FINAL_SUBMISSION_REPORT.md  handbook checklist, test results, remaining actions
│   ├── screenshots/              screenshots of the live application
│   └── postman/                  Postman collection + local environment
├── start-voyara.bat         one-click start on Windows
├── change-database-user.bat change the database user/password in server/.env
├── render.yaml              Render Blueprint for the API (no secrets inside)
├── PROJECT_STATUS.md
└── README.md
```

## Run it

Requires **Node.js 20.19+** (check with `node -v`) and a free **MongoDB Atlas** cluster.

### One click (Windows)

Double-click **`start-voyara.bat`**. The first time it asks for your Atlas database password and connection string
(Atlas → Connect → Drivers), then it generates a JWT secret, installs packages, loads the demo data and opens the API
(port 5000), the website (port 5173) and your browser. Afterwards it starts straight away.

### By hand (any OS)

```bash
# terminal 1 — API
cd server
npm install
npm run setup        # creates/checks server/.env (asks for the Atlas details, generates JWT_SECRET)
npm run seed         # demo data, only if the database is empty  (npm run seed:reset wipes and reloads)
npm run dev          # http://localhost:5000/api   health check: /api/health

# terminal 2 — website
cd client
npm install
npm run dev          # http://localhost:5173
```

Other client scripts: `npm run build` (production build into `client/dist`), `npm run preview`, `npm run lint`.
Other server scripts: `npm run db:check` (shows the database user and its roles, never the password, and tests read/write),
`npm run db:user` (change the database user or password; same as `change-database-user.bat`).

**API tests:** with the API running, `cd server && npm run test:api` (prints PASS, FAIL or BLOCKED for each check and a total).
Checks that need fresh demo data, or that would change existing reviews or bookings, are reported as BLOCKED instead of being
run. The tests add their own QA records only.

**Postman:** import `docs/postman/VOYARA.postman_collection.json` and `docs/postman/VOYARA-local.postman_environment.json`,
pick the *VOYARA local* environment and run the collection in order (Runner). Tokens and ids are saved automatically. The full run adds QA records **and changes some
existing demo records** (for example the demo traveller's profile, notification read status and seats on a demo package),
so run it in full only against a separate test database, never against the live one.

### Environment variables

`server/.env` (never committed; template in `server/.env.example`):

| Name | Purpose |
|---|---|
| `MONGODB_URI` | Atlas connection string ending in `/voyara?...` |
| `JWT_SECRET` | Long random string that signs login tokens |
| `JWT_EXPIRES_IN` | Token lifetime, default `7d` |
| `PORT` | API port, default `5000` |
| `CLIENT_URL` | Allowed browser origin(s) for CORS, comma-separated (add your Vercel URL in production) |
| `NODE_ENV` | `development` or `production` |

`client/.env` is optional: `VITE_API_URL` (default `http://localhost:5000/api`) and `VITE_USE_MOCK=true` to run the old
browser-only preview without the API. **Never commit `.env` files.**

## Demo accounts

Created by `npm run seed` (passwords stored as bcrypt hashes):

| Role | Email | Password |
|---|---|---|
| Traveller | traveller@voyara.demo | Voyara@123 |
| Travel partner | partner@voyara.demo | Voyara@123 |
| Admin | admin@voyara.demo | Voyara@123 |

The sign-in page has buttons that fill these in. If you change the admin password under **My account**, the Admin button
stops working; sign in by typing the new password instead. More (same password): `meera@`, `daniel@` (travellers), `ritu@` (suspended),
`northbound@`, `saffron@`, `tidewater@`, `monsoon@voyara.demo` (partners). `npm run seed:reset` in `server/` would restore the
original demo data, but **it deletes everything in the database first**, including all reviews and bookings.

## GitHub and deployment

| Part | Where | How it is configured |
|---|---|---|
| Code | Private GitHub repository `vats-DS07/voyara`, branch `main` | `.gitignore` excludes `.env`, `node_modules`, `dist` |
| Database | MongoDB Atlas, cluster `Cluster0`, database `voyara` | App user `voyara_app` (readWrite on `voyara` only); Network Access allows Render (`0.0.0.0/0`) |
| API | Render web service `voyara-api` → https://voyara-api-28ni.onrender.com/api | `render.yaml` Blueprint: root `server`, `npm install`, `npm start`, health `/api/health`; env `MONGODB_URI`, `CLIENT_URL` set in the dashboard, `JWT_SECRET` generated by Render |
| Website | Vercel project `voyara` → https://voyara-dun.vercel.app | Root `client`, Vite preset; env `VITE_API_URL=https://voyara-api-28ni.onrender.com/api`; `client/vercel.json` rewrites deep links to `index.html` |

Every push to `main` redeploys both the API and the website automatically. Details and the live test checklist:
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## API overview

Full detail in [`docs/API_SPECIFICATION.md`](docs/API_SPECIFICATION.md).

| Area | Base path |
|---|---|
| Auth | `/api/auth` |
| Users | `/api/users` |
| Destinations | `/api/destinations` |
| Packages | `/api/packages`, `/api/partner/packages`, `/api/admin/packages` |
| Trips, itinerary, expenses | `/api/trips` |
| Bookings and demo payments | `/api/bookings`, `/api/payments`, `/api/partner/bookings` |
| Reviews | `/api/reviews` |
| Saved items, notifications | `/api/saved`, `/api/notifications` |
| Admin | `/api/admin` (includes `/api/admin/system`: database name, database user and roles, no password) |
| Public | `/api/health`, `/api/contact`, `/api/newsletter`, `/api/settings/public` |

## Database models

Full detail, with fields, indexes and relationships, in [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md).

| Model | Holds | Main references |
|---|---|---|
| User | Travellers, partners and admins; bcrypt password hash, role, status, interests, saved travellers, partner profile | — |
| Destination | Name, description, images, categories, best months, coordinates | — |
| Package | Title, inclusions, price per person, group size, images, day plan, departures (dates and seats), status | partner → User, destination → Destination |
| Trip | Title, dates, travellers, budget, status | traveller → User, destination → Destination |
| ItineraryItem | Day, order, title, time, place, notes | trip → Trip |
| Booking | Reference, departure date, travellers, total, status, demo payment details, status history | traveller → User, partner → User, package → Package |
| Review | Rating, comment, moderation status, partner reply | booking → Booking, package → Package, traveller → User |
| Supporting | SavedItem, Notification, Expense, Activity, Message, Settings, Subscriber | user / trip as relevant |

## Design system

Defined once in `client/src/index.css` (`@theme`) and used everywhere through Tailwind classes:

- **Colour:** midnight navy `#0F1A2C` (primary), charcoal `#24272C`, graphite `#4A4F57`, muted ivory `#F8F6F1` (background),
  champagne gold `#C2A36B` (accent), muted teal `#3F7A78` (status and success)
- **Type:** Manrope for headings and buttons, Inter for body text
- **Shape:** 10px controls, 16px cards, 20px photography
- **Signature element:** the hero search styled as a boarding pass, with a perforated stub holding the search action

## Screenshots

Captured from the live deployment (https://voyara-dun.vercel.app) on 6 December 2026. The dashboard shots use a QA test
account ("Asha") with a QA trip, not real customer data.

| Page | Screenshot |
|---|---|
| Home | ![Home](docs/screenshots/01-home.jpg) |
| Destinations | ![Destinations](docs/screenshots/02-destinations.jpg) |
| Packages | ![Packages](docs/screenshots/03-packages.jpg) |
| Package detail | ![Package detail](docs/screenshots/04-package-detail.jpg) |
| Traveller overview | ![Traveller overview](docs/screenshots/05-traveller-overview.jpg) |
| Trip planner | ![Trip planner](docs/screenshots/06-trip-planner.jpg) |
| Phone width, 390 px (trip, destination, packages) | ![Mobile](docs/screenshots/07-mobile-390px.jpg) |

## Limitations and future scope

- **Payment is simulated.** There is no payment gateway; `POST /api/payments/mock` accepts only a demo "success" or
  "failure" outcome.
- **No email service.** Password-reset links are printed in the API terminal only when running locally (not in
  production), so on the live site a forgotten password cannot be reset by the user; notifications are in-app only.
- **Package images** are chosen from a photo library or given as URLs; there is no file upload.
- **Bookings are completed by an admin action** ("complete past trips"), not by a scheduled job.
- **Render free plan:** the API sleeps when idle, so the first request can take up to a minute.
- **The token is kept in `localStorage`**, which is simple but readable by scripts on the page; httpOnly cookies would be safer.
- **API tests** are a script (`server/tests/api.test.js`) run against a running server, not an automated test framework.

Future scope: real email (password reset, booking emails), image upload to cloud storage, a sandbox payment gateway,
scheduled completion of past bookings, Jest + Supertest tests in CI, and httpOnly cookie sessions.

## Credits and acknowledgements

- **Libraries:** React, React Router, Vite, Tailwind CSS, Axios, Lucide icons, Recharts, Leaflet and React Leaflet (map tiles
  from OpenStreetMap contributors), jsPDF, Inter and Manrope fonts (Fontsource); Express, Mongoose, jsonwebtoken, bcryptjs,
  express-rate-limit, helmet, dotenv, cors. Each is used under its own open-source licence.
- **Photography:** [Unsplash](https://unsplash.com) (Unsplash licence). Partners, prices and testimonials are demo content.
- **AI assistance:** I used Claude, an AI assistant made by Anthropic, extensively in this project: to write and fix
  backend and frontend code, run tests, set up the deployment and write the documentation. My part was to choose the
  project, set the requirements and rules (for example, never resetting or deleting existing data), direct the work,
  review and approve changes before they were committed and pushed, make the design and security decisions, and set up
  and control the accounts used (GitHub, MongoDB Atlas, Render and Vercel), including entering their credentials myself.
