# CompileX Beginner Guide

CompileX is the current name for this project, originally called CodeForgeAI. Its intended college-project title is **CompileX: AI-Powered Competitive Programming & Intelligent Peer Code Review Platform**. This repository is the existing CodeForgeAI application, rebranded and kept on its original architecture. Peer review is not implemented yet.

## What the main technologies mean

- **Frontend** = what the user sees in a browser. This project uses React, JavaScript, HTML, and CSS.
- **React** builds the page from reusable pieces called components. `frontend/src/App.jsx` connects the pages and routes.
- **Vite** serves the frontend while you develop and bundles it for deployment. Its dev server is on port 5173.
- **Backend** = the server that processes requests. This project uses Node.js to run JavaScript outside the browser and Express to define HTTP routes.
- **API** = the communication bridge between frontend and backend. For example, the frontend requests `GET /api/problems` to load problems.
- **MongoDB** stores users, problems, and submissions. **Mongoose** defines their shapes (models) and lets backend code query MongoDB.
- **Environment variables** are configuration values kept outside source code, usually in an ignored `.env` file. Do not commit that file or share its contents.
- **CORS** is a browser security rule. The backend explicitly allows local frontend and admin origins to call it.

## Project folders

```text
CodeforgeAI/
├── backend/       Express API, MongoDB models, authentication, AI and judging routes
├── frontend/      React app for users, built and served with Vite
├── admin/         Separate React/Vite admin interface
├── screenshots/   Images used by the README
├── README.md      Original project overview and API summary
├── COMPILEX_BEGINNER_GUIDE.md
├── COMPILEX_ARCHITECTURE.md
├── COMPILEX_FILE_GUIDE.md
└── RUN_COMPILEX.md
```

Each app has its own `package.json`, dependencies, and commands. Run npm commands inside the matching folder.

## How a browser request travels

1. React renders a screen such as the problem list.
2. The screen uses Axios to send an HTTP request to the Express backend.
3. Vite proxies `/api` requests to `http://localhost:5000` during local development.
4. Express selects the matching route, checks authentication where needed, and runs its logic.
5. Mongoose reads or writes MongoDB documents.
6. Express returns JSON, and React uses it to update the screen.

## Accounts and authentication

The user model is in `backend/src/models/User.js`. Passwords are hashed with bcryptjs. After login, the backend signs a JWT access token with `JWT_SECRET`; the frontend stores that access token in browser local storage and sends it in the `Authorization` header. A separate refresh token is stored in an HTTP-only cookie (JavaScript in the browser cannot read it) and is signed with `REFRESH_TOKEN_SECRET`.

Registration uses a one-time email code (OTP). Email is sent through Gmail in development or Resend in production. Google and GitHub sign-in use Firebase in the browser, then send the resulting profile to the backend. Firebase values are configuration, not a substitute for enabling those providers in the Firebase project.

## Problems, code, and submissions

Problems are MongoDB documents described by `backend/src/models/Problem.js`. Admin routes create, update, delete, and bulk import them. The user screen loads a problem and displays the starter code in a simple editor in `frontend/src/pages/Solve.jsx`.

When a user runs or submits code, the frontend posts the code, language, and problem ID to `/api/submissions/run` or `/api/submissions`. The backend prepares inputs and calls the Judge0 Community endpoint via RapidAPI. Judge0 compiles/runs the code and returns output and verdicts. The backend saves submissions and updates user progress. This is an external service; a Judge0/RapidAPI key and network access are needed to execute code.

## AI features

The frontend sends a hint or review request to `/api/ai/hint` or `/api/ai/analyze`. The Express route forwards it to Groq's chat completions API and returns the response. `GROQ_API_KEY` is required for live answers. Without it, the app returns a fallback message. AI is not used to execute code.

## Admin interface

`admin/` is a separate React app, served by Vite. Its login form calls `/api/users/admin-login`; admin-only API routes verify the JWT's `isAdmin` claim. The admin UI can manage problems and users. The admin dev server uses Vite's default port 5173 unless another process already occupies it (then Vite will select another port); check the printed URL. The backend CORS allowlist should include the actual admin origin through `ADMIN_URL` if it is not a localhost origin (localhost is allowed by the current backend).

## Configuration and external services

The committed `.env.example` files are templates; they are not credentials. Copy the backend template to `backend/.env`, then put your actual values there. A backend `.env` already exists locally in this checkout; its values were not displayed or copied. Do not replace your existing MongoDB URI. If its database path is missing, append `/compilex` before the query string, if compatible with your Atlas cluster.

Required for the server to start:

- `MONGODB_URI`: your existing MongoDB Atlas connection string. Obtain it from Atlas's Connect dialog. The backend selects the `compilex` database; Atlas must allow your computer's IP and the database user/password must be valid.

Required for core feature groups:

- `JWT_SECRET`, `REFRESH_TOKEN_SECRET`: long private random strings you generate locally; required for login/admin authentication.
- `GMAIL_USER` and `GMAIL_PASS` (Gmail App Password) or `RESEND_API_KEY`: required to deliver OTP and reset emails. Never use your normal Gmail password.
- `JUDGE0_API_KEY`: a RapidAPI key with access to the configured Judge0 CE API; required for actual execution/submission.
- `GROQ_API_KEY`: from Groq's developer console; required for live AI responses.
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`: Firebase web app config; required only for Google/GitHub OAuth.

Optional/local settings:

- `PORT` (default 5000), `FRONTEND_URL` (default local frontend port 5173), `ADMIN_URL` (allowed admin origin), `NODE_ENV` (development locally), `EMAIL_FROM`, and `EMAIL_TO` (support inbox).
- Payments are disabled. Razorpay values are not needed and must not be added.

## Start, stop, and restart

Follow the exact Windows commands in [RUN_COMPILEX.md](RUN_COMPILEX.md). Keep the backend and frontend terminals open while using the app. Admin is optional. Press `Ctrl+C` in each terminal to stop its server; run the same command again to restart.

## Common problems

- **Backend exits before listening:** check that `MONGODB_URI` exists and is valid. In Atlas, confirm the database user, password encoding, and IP access list. The server connects before listening.
- **`EADDRINUSE`:** another program already uses port 5000/5173. Stop that process or use a different configured port and update proxy/URLs consistently.
- **Browser says network error/CORS:** keep both servers running and use the URL printed by Vite. Check `FRONTEND_URL`/`ADMIN_URL` if using a non-local URL.
- **OTP is not received:** configure Gmail App Password or Resend. The email send call reports an error if provider credentials are missing.
- **Code execution fails:** confirm `JUDGE0_API_KEY`, RapidAPI subscription/access, and internet access.
- **AI returns a fallback:** configure `GROQ_API_KEY`.
- **Google/GitHub sign-in fails:** configure Firebase web app values and enable the providers in Firebase Authentication.
- **Admin login is rejected:** use an existing admin user; ordinary registration does not automatically grant administrator access.

## Files a beginner should treat carefully

Start with documentation and UI components. Before changing backend routes, authentication middleware, database models, `package.json`, lockfiles, or `.env`, understand their callers and make a backup/branch. Never commit `.env`, real credentials, tokens, or database dumps. `backend/src/server.js` is the server entry point; changing its route registration or Mongo connection affects the whole API.

The detailed request flow is in [COMPILEX_ARCHITECTURE.md](COMPILEX_ARCHITECTURE.md), and important files are explained in [COMPILEX_FILE_GUIDE.md](COMPILEX_FILE_GUIDE.md).
