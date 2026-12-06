# VOYARA

**Plan beautifully. Travel freely.**

Voyara is a travel planning and booking platform built with the MERN stack as an academic project. Travellers discover
destinations, plan trips day by day and request bookings on partner packages; travel partners publish and manage packages;
administrators moderate the platform.

> Voyara is a demonstration project. It does not sell real airline or hotel reservations, payment is a clearly labelled
> **demo payment**, and no card details are ever collected.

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
trips) · review moderation · reports with CSV export · platform settings (pause bookings, partner sign-ups). (The "reset demo data" button appears only in the optional browser-only preview mode, `VITE_USE_MOCK=true`; it never touches MongoDB.)

**Everywhere:** toasts, confirmation dialogs, loading, empty and error states, pagination, filters, notification bell, responsive
layouts from 360 px phones to desktop.

## Technology

| Layer | Stack |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Axios, Lucide icons, Recharts, Context API, Leaflet (maps), jsPDF (PDFs) |
| Backend | Node.js 20.19+, Express 5, MongoDB Atlas, Mongoose 9, JSON Web Tokens, bcryptjs, express-rate-limit, dotenv, CORS |
| Tools | VS Code, Git, GitHub, Postman |
| Deployment | Vercel (client), Render (API) |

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
pick the *VOYARA local* environment and run the collection in order (Runner). Tokens and ids are saved automatically.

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

The sign-in page has buttons that fill these in. More (same password): `meera@`, `daniel@` (travellers), `ritu@` (suspended),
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

## Credits

Photography from [Unsplash](https://unsplash.com) (Unsplash licence). Partners, prices and testimonials are demo content.
