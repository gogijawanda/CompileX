# Run CompileX on Windows

The repository has three separate applications. Use PowerShell or Command Prompt and keep each running service in its own terminal. Do not run `npm run dev` from the repository root: the root package is not the app package.

## One-time setup

1. Install Node.js 18 or newer and npm. This checkout was inspected with Node v24.18.0 and npm is installed.
2. Backend dependencies are already present in this checkout. For a fresh checkout, run `npm install` separately inside `backend`, `frontend`, and `admin`.
3. Preserve the existing `backend/.env`. Confirm it has `MONGODB_URI` without printing the value. The backend must also have actual `JWT_SECRET` and `REFRESH_TOKEN_SECRET` values for auth; generate private random strings yourself. For local email OTP, set `GMAIL_USER` and `GMAIL_APP_PASSWORD` (a Gmail App Password, not the normal account password). Restart the backend after editing `.env` so it reads the new values. The older `GMAIL_PASS` variable is also accepted.
4. `frontend/.env` is optional for local dev because the frontend defaults to `http://localhost:5000` and Vite proxies `/api` to that port. Firebase values are needed only for Google/GitHub OAuth.
5. `JUDGE0_API_KEY` (RapidAPI Judge0 access) and `GROQ_API_KEY` (Groq) are needed for actual code execution and live AI. Payments are disabled and need no credentials.

## Terminal 1 — backend API

```powershell
cd C:\Projects\compilex\backend
npm run dev
```

The backend reads `PORT` or defaults to **5000** and selects the existing `compileX` database (including the uppercase `X`). It connects to MongoDB before it begins listening, so `MONGODB_URI` and Atlas network access must be working. When it starts, open `http://localhost:5000/` or `http://localhost:5000/api/health` in a browser. The health response should contain `"status":"ok"`.

For an empty problem list, populate the bundled 165-problem dataset once from the `backend` directory with `npm run seed`. The import adds only missing problem numbers/slugs and skips existing problems; it does not alter users or submissions. Then reload `http://localhost:5173/problems`.

On Windows, if Node's only DNS server is `127.0.0.1`, the backend temporarily switches Node's resolver to Google Public DNS so it can discover Atlas hosts from the `mongodb+srv` URI. This only addresses SRV DNS lookup. It does not change TLS security or resolve a separate TLS handshake error.

## Terminal 2 — user frontend

```powershell
cd C:\Projects\compilex\frontend
npm run dev
```

The Vite config uses port **5173** and requires it to be free. Open `http://localhost:5173/`. The user app sends API requests through the Vite `/api` proxy to port 5000.

## Terminal 3 — admin (optional)

```powershell
cd C:\Projects\compilex\admin
npm run dev
```

The admin Vite config uses port **5174** and requires it to be free. Open `http://localhost:5174/`. Its `/api` requests proxy to port 5000; `admin/src/utils/constants.js` uses the local API unless `VITE_API_URL` is set.

## Build commands

Run from each application directory:

```powershell
cd C:\Projects\compilex\frontend
npm run build

cd C:\Projects\compilex\admin
npm run build
```

The backend has `npm start` and `npm run dev`; it has no separate build step.

## Stop and restart

- In each terminal press **Ctrl+C** once to stop that server.
- To restart a server, go back to its folder and run the same `npm run dev` command again.
- Leave Terminal 1 running while using either web app because API requests depend on it.
- To use only the user app, keep Terminals 1 and 2 open. Admin is optional.

## Useful URLs

- User app: `http://localhost:5173/`.
- Backend root: `http://localhost:5000/` (unless `PORT` changes).
- Health: `http://localhost:5000/api/health`.
- Admin: `http://localhost:5174/`.

## Troubleshooting

- If the backend reports MongoDB connection failure, follow [COMPILEX_TROUBLESHOOTING.md](COMPILEX_TROUBLESHOOTING.md). Never paste the URI into chat or logs.
- If port 5000 is occupied, stop the old backend or change `PORT` and also update the frontend proxy target.
- If the API health URL cannot open, first check that the backend printed its listening message and that Windows Firewall/local security permits localhost access.
- OTP requires Gmail App Password or Resend configuration. AI and judge integrations need their own real credentials.
- If the frontend chooses another port, its default localhost CORS rule allows localhost origins. If using a custom host/origin, update `FRONTEND_URL` or `ADMIN_URL`.
