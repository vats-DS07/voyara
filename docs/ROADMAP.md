# Voyara — Development Roadmap

| Phase | Scope | Status |
|---|---|---|
| 1 | Environment, project folder | Done |
| 2 | Architecture: README, database design, API spec, journeys | Done |
| 3a | Design system, landing page, all public pages | Done — design approved |
| 3b | Traveller, partner and admin dashboards; trip planner; checkout with mock payment | Done — tested in preview mode (TEST_REPORT Part B) |
| 4 | Backend: Express API, MongoDB models, auth, business rules (13 modules, `BACKEND_ROADMAP.md`) | Done — 184/184 API checks against Atlas; least-privilege database user verified |
| 5 | Integration: frontend uses the API by default | Done — all traveller, partner, admin and public pages verified with real data |
| 6 | Testing: journeys, permissions, invalid input, persistence, Postman | Done (TEST_REPORT Parts 0 and A); 14 review checks BLOCKED (test-data limitation; database kept, not reset); manual click-through rehearsal recommended |
| 7 | Deployment: Atlas, Render (API), Vercel (client) | Done — https://voyara-dun.vercel.app and https://voyara-api-28ni.onrender.com/api |
| 8 | Submission: Git history, screenshots, any report format your university asks for | Not started — Git steps in `docs/DEPLOYMENT.md` |

Not built: dark/light theme switch (bonus), image upload, real email.

## Phase 7 — deployment checklist

- **Atlas:** Network Access must allow Render (0.0.0.0/0 for a student project); the same connection string is used.
- **Render:** Blueprint from `render.yaml`, or a Web Service with root directory `server`, build `npm install`, start
  `npm start`. Environment: `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=7d`, `NODE_ENV=production`,
  `CLIENT_URL=https://<app>.vercel.app`. The demo data is already in Atlas. Full steps: `docs/DEPLOYMENT.md`.
- **Vercel:** root directory `client`, framework Vite, environment `VITE_API_URL=https://<api>.onrender.com/api`.
  `client/vercel.json` already rewrites deep links to the SPA.
- **Verify on the live URLs:** register, sign in, refresh (data persists), complete a booking with the demo payment, admin pages.
