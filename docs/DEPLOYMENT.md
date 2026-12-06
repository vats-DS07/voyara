# VOYARA — GitHub and Deployment Guide

_Prepared 6 December 2026. **Nothing has been pushed or deployed yet.** Each step below is for the project owner to run.
The status column says what has actually been checked._

| Item | Status |
|---|---|
| `.gitignore` excludes `node_modules/`, `dist/`, `.env`, `.env.*` (keeps `.env.example`) | Checked |
| No secrets in project files (database users, connection strings, JWT secrets) | Checked — see `TEST_REPORT.md` Part 0 |
| App runs with a least-privilege database user (`readWrite` on `voyara` only) | Checked |
| `render.yaml` (API) and `client/vercel.json` (website) | Written; **not yet used on Render/Vercel** |
| `trust proxy` on in production (correct visitor IPs for the sign-in rate limiter behind Render) | Code checked locally; **not verified on Render** |
| Git repository, GitHub push, Render deploy, Vercel deploy, live tests | **Not done** |

---

## 1. Create the Git repository (Command Prompt, in the project folder)

```bat
cd /d "D:\Semester things-3\Backend\VOYARA"
git init -b main
git add .
```

**Check before the first commit.** Both of these must pass:

```bat
git check-ignore -v server\.env
git status --short | findstr /i ".env"
```

- The first command must print a line ending in `server\.env` (meaning Git ignores it).
- The second may list only `server/.env.example` and `client/.env.example`. If anything else appears (e.g. `server/.env`),
  stop and run `git rm --cached <file>`.

Also make sure `node_modules` is not staged: `git status --short | findstr node_modules` must print nothing.

Then commit:

```bat
git commit -m "VOYARA: MERN travel planning and booking platform"
```

Commit in smaller steps if your university marks commit history (for example docs, server, client, tests).

## 2. Push to GitHub (private first)

1. On github.com create a **new private repository** named `voyara`, **without** a README or .gitignore (the project has them).
2. Then:

```bat
git remote add origin https://github.com/<your-username>/voyara.git
git push -u origin main
```

3. On GitHub, open the repository and search for `.env` and `mongodb+srv` in the file list: only `.env.example` files and the
   `USER:PASS@cluster0.xxxxx` placeholder should appear. Make the repository public only if your submission requires it.

**If a secret is ever pushed:** deleting the file is not enough (it stays in the history). Change the database user's
password in Atlas (Database Access → Edit → Edit Password), run `change-database-user.bat`, and change `JWT_SECRET`
(which signs everyone out).

## 3. Database (MongoDB Atlas)

- Network Access: Render's free plan has no fixed IP address, so add `0.0.0.0/0` (any address). This is common for student
  projects; the database user's password still protects the data.
- The deployed API can use the same `voyara_app` user and connection string as your PC. Copy it from your `server/.env` into
  Render yourself; never paste it into chat or a document.
- Both your PC and the live site will then share the same data, including your existing reviews and bookings. Never run
  `npm run seed:reset` (locally or in Render's shell): it would delete them for both. `npm run seed` is also not needed; it does
  nothing when the database already has data.

## 4. API on Render

**Blueprint (uses `render.yaml`):** Render → New → Blueprint → connect the GitHub repository. Render reads `render.yaml`,
creates the `voyara-api` web service (root `server`, `npm install`, `npm start`, health check `/api/health`), generates
`JWT_SECRET`, and asks you for:

| Variable | Value |
|---|---|
| `MONGODB_URI` | The connection string from your `server/.env` |
| `CLIENT_URL` | Your Vercel address, e.g. `https://voyara.vercel.app` (add it after step 5, then redeploy) |

**Or by hand:** New → Web Service → root directory `server`, build `npm install`, start `npm start`, and the variables
`MONGODB_URI`, `JWT_SECRET` (long random text), `JWT_EXPIRES_IN=7d`, `NODE_ENV=production`, `CLIENT_URL`.

Check: open `https://<your-api>.onrender.com/api/health`; it should show `{"status":"ok"}`. The free plan sleeps after
inactivity, so the first request can take up to a minute.

The demo data is already in Atlas from your PC, so no seed step is needed.

## 5. Website on Vercel

Vercel → Add New Project → import the repository → **Root Directory `client`**, framework Vite (build `npm run build`, output
`dist`). Environment variable:

| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://<your-api>.onrender.com/api` |

Leave `VITE_USE_MOCK` unset. `client/vercel.json` already sends every page address to `index.html`, so refreshing a deep link
works.

Then put the Vercel address in Render's `CLIENT_URL` (both addresses may be listed, comma-separated:
`https://voyara.vercel.app,http://localhost:5173`) and redeploy the API.

## 6. Verify the live site (record the results in `TEST_REPORT.md`)

- [ ] `/api/health` answers `ok`
- [ ] Home, destinations and packages load real data (no "Cannot reach the server")
- [ ] Sign in as traveller, partner and admin (demo accounts)
- [ ] Register a new traveller, refresh the page and stay signed in
- [ ] Create a trip, refresh, and check it is still there
- [ ] Book a package: failed demo payment, then successful demo payment; partner confirms
- [ ] Traveller cannot open `/admin`, and the API refuses admin calls (403)
- [ ] Deep link refresh (e.g. `/destinations/kyoto`) works
- [ ] No CORS errors in the browser console

Only after these pass should the handbook's "Deployment" row be marked COMPLETE.
