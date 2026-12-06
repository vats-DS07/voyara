# VOYARA API (server)

Node.js + Express 5 REST API with MongoDB Atlas (Mongoose 9), JWT authentication, bcrypt password hashing and role-based access
for travellers, travel partners and administrators.

## Run it

Easiest on Windows: double-click **`start-voyara.bat`** in the project folder. Or by hand:

```bash
cd server
npm install
npm run setup      # checks .env, generates JWT_SECRET, adds the /voyara database name
npm run seed       # loads demo data (only when the database is empty)
npm run dev        # http://localhost:5000/api  (restarts on file changes)
```

| Script | What it does |
|---|---|
| `npm run dev` | Start with nodemon (development) |
| `npm start` | Start with node (production) |
| `npm run setup` | Prepare `.env` without printing secrets |
| `npm run seed` | Load demo data if the database is empty |
| `npm run seed:reset` | **Delete all VOYARA data** and load the demo data again |
| `npm run test:api` | End-to-end HTTP checks against the running API; prints PASS / FAIL / BLOCKED per check. Adds QA records; never changes existing reviews or bookings |
| `npm run db:check` | Shows the database name, user and roles (never the password) and tests a write |
| `npm run db:user` | Change the database user name/password in `.env` (same as `change-database-user.bat`) |

Health check: `GET http://localhost:5000/api/health` → `{ "status": "ok" }`.

## Environment (`server/.env`, never committed)

| Name | Example | Purpose |
|---|---|---|
| `PORT` | `5000` | Port to listen on |
| `MONGODB_URI` | `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/voyara?retryWrites=true&w=majority` | Atlas connection string. Use a database user with only `readWrite` on `voyara` |
| `JWT_SECRET` | 96 random hex characters | Signs login tokens |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CLIENT_URL` | `http://localhost:5173` | Allowed browser origin(s) for CORS, comma-separated |
| `NODE_ENV` | `development` | `production` hides internal error messages and trusts one proxy hop (Render) |

## Folder structure

```
server/
├── server.js          entry point: loads .env, connects to MongoDB, starts listening
├── app.js             Express app: CORS, JSON body parsing, routes, 404 and error handler
├── config/db.js       MongoDB connection
├── models/            Mongoose schemas (User, Destination, Package, Trip, ItineraryItem, Expense,
│                      Booking, Review, SavedItem, Notification, Activity, Message, Settings, Subscriber)
├── controllers/       request handlers (validation + database work), one file per area
├── routes/            URL → middleware → controller, one file per area
├── middleware/        protect (JWT), authorize (roles), rate limiter, error handler
├── utils/             presenters (response shapes), validators, dates, pagination, booking reference, ratings, notifications
├── seed/              seed.js + demoData.json (fictional demo data)
├── scripts/           setup-env.js (prepare .env, change database user), check-db.js
└── tests/             api.test.js (end-to-end API checks)
```

## How a request flows

`routes/*.js` → `protect` (verifies the JWT and loads `req.user`) → `authorize('partner')` (role check) →
controller (validates input, queries MongoDB **filtered by the signed-in user's id**) → presenter (shapes the JSON) →
response. Any thrown error goes to `middleware/errorMiddleware.js`, which answers `{ message, errors? }` with the right status code.

## Key rules enforced on the server

- Passwords are stored only as bcrypt hashes (`models/User.js`); the hash is never returned.
- Roles come from the database user loaded by `protect`, never from the request body. Public registration cannot create admins.
- Ownership: trips, bookings, packages, reviews, saved items and notifications are always queried with the owner's id;
  other people's records return **404**.
- Booking price and total are copied from the package on the server. Seats are reserved during the demo payment with
  **one atomic conditional update**, so two travellers cannot take the last seat.
- Booking status changes follow the status machine (`utils/constants.js` → `ADMIN_TRANSITIONS` and the controllers).
- Payments are **MOCK/DEMO only**: no card or bank data is accepted or stored. A booking is claimed (`paymentLockedAt`)
  before seats are reserved, so the same booking paid twice at once reserves seats only once; failures roll the seats back.
- Changing or resetting a password invalidates every older JWT (`passwordChangedAt`, checked in `protect`).
- Security headers via `helmet`; rate limits on login, forgot-password and registration; ids from request bodies are checked
  with `mongoose.isValidObjectId` before queries.

## Live deployment

API on Render: https://voyara-api-28ni.onrender.com/api (health: `/api/health`), defined in `../render.yaml`.
Environment variables are set in the Render dashboard (never in the repository). The free plan sleeps when idle; the first
request after a pause can take up to a minute.

Full endpoint list: `docs/API_SPECIFICATION.md`. Response shapes: `docs/FRONTEND_INTEGRATION.md`. Collections: `docs/DATABASE_DESIGN.md`.
