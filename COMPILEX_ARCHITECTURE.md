# CompileX Architecture

CompileX keeps the existing CodeForgeAI architecture. It is a three-app repository: a React user frontend, an Express API, and a separate React admin frontend. MongoDB is the persistent database.

## Main application path

```text
User's browser
     │ renders pages and collects input
     ▼
React + Vite frontend (development: http://localhost:5173)
     │ HTTP/JSON requests under /api
     ▼
Express + Node.js backend (default: http://localhost:5000)
     │ Mongoose queries
     ▼
MongoDB Atlas
```

In development, Vite's proxy in `frontend/vite.config.js` forwards `/api` to port 5000. In production, the configured API URL is used by the frontend. Express checks CORS origins and may check JWT authentication before handling protected requests.

## Code submission and execution

```text
User writes code in the React problem solver
     ▼
Frontend POSTs code, language, and problem ID to /api/submissions/run or /api/submissions
     ▼
Express validates the user token and loads the problem/test cases through Mongoose
     ▼
Backend sends source code and input to Judge0 CE through RapidAPI
     ▼
Judge0 compiles/runs the code and returns status, output, and errors
     ▼
Backend compares output with expected output and saves submission/progress in MongoDB
     ▼
JSON result returns to React and is shown in the result panel/history
```

The external Judge0/RapidAPI key is `JUDGE0_API_KEY`. Without it, code execution cannot be confirmed or used successfully. This repository does not include a local sandbox runner.

## AI request

```text
User asks for a hint or code review
     ▼
React sends context and request to /api/ai/hint or /api/ai/analyze
     ▼
Express adds the tutor/review instructions and calls Groq's API
     ▼
Groq returns generated text
     ▼
Express sends the answer to React for display
```

`GROQ_API_KEY` is required for live AI. The API route returns a fallback message when the key is missing; AI does not run submitted code.

## Authentication

```text
Sign-up/login form ──HTTP──► Express users route ──► MongoDB User document
                                  │
                                  ├─ bcryptjs hashes/compares passwords
                                  ├─ email provider sends verification/reset OTP
                                  ├─ JWT access token returned to React
                                  └─ HTTP-only refresh-token cookie set in browser
```

React stores its access token in local storage and sends it as a bearer token. The refresh token uses an HTTP-only cookie, so page JavaScript cannot read it. `authMiddleware` checks protected API requests. Admin middleware also checks the token's `isAdmin` claim.

Google and GitHub OAuth are initiated by Firebase in the frontend. The resulting identity profile is sent to the backend OAuth endpoint, which finds or creates a MongoDB user.

## Admin requests

```text
Administrator's browser
     ▼
React admin app (Vite; default port 5173 unless occupied)
     │ HTTP requests to configured API URL
     ▼
Express admin-login and admin-protected routes
     │ Mongoose
     ▼
MongoDB users and problems
```

The admin interface is independent of the main user frontend and has its own `package.json`. The admin must already exist as an administrator; normal registration does not grant admin privileges.

## Database models

- `User` stores login information, profile fields, roles, streak/rating, and references to solved/attempted/bookmarked problems.
- `Problem` stores descriptions, examples, constraints, starter code, wrappers, test cases, tags, and visibility/difficulty settings.
- `Submission` stores a user's code, language, problem, verdict, output, and timing/test information.

Mongoose defines these document shapes and queries MongoDB. The backend connects to MongoDB before it starts listening for HTTP traffic.

## Key route groups

- `/api/users`: registration, OTP verification, login, refresh/logout, profile, leaderboard, analytics, admin login/user management.
- `/api/problems`: problem lists/details and admin problem CRUD/import.
- `/api/submissions`: run code, submit code, and retrieve a user's history.
- `/api/ai`: hints and code analysis through Groq.
- `/api/health`: basic health JSON; `/`: API identity JSON.
- `/api/payments`: disabled and not mounted. No Razorpay initialization is performed at server startup.

## Local ports

- Backend: `PORT` or 5000.
- User frontend: 5173, explicitly set in `frontend/vite.config.js`; `/api` proxies to 5000.
- Admin frontend: Vite default (normally 5173), which conflicts with the user frontend if both bind the same port. Vite automatically tries another port when 5173 is taken; check the printed address. Configure an explicit separate admin port if needed for stable local use.
