# CompileX File Guide

This guide lists the files that control the main application flow. Paths are relative to the repository root.

## Backend

| File | Purpose and contents | Effect of changes |
|---|---|---|
| `backend/src/server.js` | Main Express entry point. Loads environment variables, configures CORS/body/cookies, registers routes, connects MongoDB, and starts the HTTP listener. | Route, security, database, or startup changes affect the entire API. |
| `backend/src/routes/users.js` | Registration/OTP, login, JWT refresh/logout, OAuth, profile, leaderboard, insights, admin login and user management. | Changes can affect sign-in, accounts, admin access, and profile behavior. |
| `backend/src/routes/problems.js` | Public problem listing/details and admin problem CRUD/bulk import. | Changes affect problem visibility, access, and admin editing. |
| `backend/src/routes/submissions.js` | Run/submit routes, Judge0 requests, verdict processing, submission history and progress updates. | Changes affect code execution and saved results. |
| `backend/src/routes/ai.js` | Calls Groq for tutor hints and code analysis. | Changes affect AI prompts, API calls, and fallback behavior. |
| `backend/src/routes/payments.js` | Legacy Razorpay routes. It is intentionally not imported/mounted by `server.js`; retain it dormant while payments are disabled. | Mounting it re-enables payment endpoints and requires Razorpay configuration. |
| `backend/src/middleware/auth.js` | Verifies bearer JWTs and enforces admin claims. | Errors can lock users/admins out or weaken protected routes. |
| `backend/src/models/User.js` | Mongoose shape for accounts, auth state, profile, score, roles, and saved problem references. | Schema changes affect persisted user data and routes. |
| `backend/src/models/Problem.js` | Mongoose shape for problem text, examples, code templates, hidden tests, tags, and flags. | Schema changes affect admin editing and judging. |
| `backend/src/models/Submission.js` | Mongoose shape for submitted code and judge results. | Schema changes affect history and analytics. |
| `backend/src/utils/sendEmail.js` | Email provider selection and verification/reset/support email templates. | Changes affect OTP delivery and account recovery. |
| `backend/.env.example` | Names and formats of backend settings; contains placeholders only. | Keep aligned with environment variables read by backend code. |
| `backend/.env` | Local private credentials and configuration (ignored by Git). | Do not commit, paste, or overwrite it. |
| `backend/package.json` | Backend scripts and runtime dependencies. | Script/dependency changes may require lockfile updates. |
| `backend/seed.js` | Local database seed script currently present in this checkout. | Inspect its operations before running because it writes database records. |

## User frontend

| File | Purpose and contents | Effect of changes |
|---|---|---|
| `frontend/src/main.jsx` | React entry point; creates the root app and providers. | Provider setup changes affect the whole user app. |
| `frontend/src/App.jsx` | Main route table, layout, global loading and protected routes. | Changes affect navigation and page access. |
| `frontend/src/context/AppContext.jsx` | Shared login/session, Axios API settings, toasts, and offline state. | Changes affect auth state and every page using shared context. |
| `frontend/src/components/Navbar.jsx` | Main navigation, account menu, sign-in dialogs, brand. | Changes affect all standard pages and navigation. |
| `frontend/src/components/AuthModals.jsx` | Login/register forms, OTP and Firebase sign-in controls. | Changes affect account creation and login UI. |
| `frontend/src/hooks/useAuth.js` | Google/GitHub Firebase OAuth helpers. | Changes affect OAuth sign-in. |
| `frontend/src/firebaseConfig.js` | Reads Firebase web configuration from `VITE_FIREBASE_*` variables. | Missing/wrong values break Firebase OAuth. |
| `frontend/src/pages/Home.jsx` | Landing page content and calls to register/login. | Changes affect the public homepage. |
| `frontend/src/pages/Problems.jsx` | Problem search/filter/list and navigation to a problem. | Changes affect problem discovery. |
| `frontend/src/pages/Solve.jsx` | Problem description, code editor, run/submit, AI hints, and results. | Changes affect the primary coding workflow. |
| `frontend/src/pages/Dashboard.jsx` | Progress charts, analytics, mock interview and AI review views. | Changes affect progress and analysis UI. |
| `frontend/src/pages/Profile.jsx` | User profile, recent submissions, badges and profile editing. | Changes affect account profile display. |
| `frontend/src/pages/Leaderboard.jsx` | Displays leaderboard data from the backend. | Changes affect rankings display. |
| `frontend/src/components/Seo.jsx` | Per-page title and social metadata. | Changes affect browser/search metadata. |
| `frontend/src/styles/globals.css` | Shared styles, design tokens, badges, buttons and global layout. | Changes may affect many components at once. |
| `frontend/vite.config.js` | Vite build configuration, fixed port 5173 and `/api` proxy to port 5000. | Changes affect local startup, API forwarding, and frontend build chunking. |
| `frontend/index.html` | HTML shell, page metadata, and root element. | Changes affect initial browser title and metadata. |
| `frontend/.env.example` | Frontend API URL and Firebase variable placeholders. | Keep in sync with frontend configuration readers. |
| `frontend/package.json` | Frontend scripts and dependencies. | Dependency/script changes may require its lockfile. |

## Admin frontend

| File | Purpose and contents | Effect of changes |
|---|---|---|
| `admin/src/main.jsx` | Admin React entry point. | Provider/root changes affect the admin UI. |
| `admin/src/App.jsx` | Admin routes and authentication state. | Changes affect page navigation and access. |
| `admin/src/pages/LoginPage.jsx` | Admin sign-in form. | Changes affect admin login UI. |
| `admin/src/pages/ProblemsPage.jsx` | Problem table and editing/import controls. | Changes affect problem administration. |
| `admin/src/pages/UsersPage.jsx` | User management. | Changes affect administrative user actions. |
| `admin/src/pages/StatsPage.jsx` | Admin statistics display. | Changes affect platform metrics UI. |
| `admin/src/utils/apiFetch.js` | Adds auth and sends requests to the API. | Changes affect all admin API calls. |
| `admin/src/utils/constants.js` | API URL and storage key constants; currently includes a deployed backend fallback. | Configure this for a local backend before local admin API use if needed. |
| `admin/vite.config.js` | Admin Vite configuration; no port is currently set. | Add a separate port here for stable simultaneous frontend/admin use. |
| `admin/index.html` | Admin page HTML shell and browser title. | Changes affect initial admin title/metadata. |
| `admin/package.json` | Admin scripts and dependencies. | Dependency/script changes may require its lockfile. |

## Root documentation and project files

`README.md` is the project overview. `RUN_COMPILEX.md` contains exact startup commands. `COMPILEX_ARCHITECTURE.md` explains request flows. `COMPILEX_BEGINNER_GUIDE.md` explains terminology and setup. `package.json` at the root is an existing local addition and is not the application’s startup package; use the package files inside `backend`, `frontend`, and `admin`.
