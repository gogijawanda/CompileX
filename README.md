# CompileX

CompileX is a full-stack platform for practising data structures and algorithms. Choose a problem, test your code against sample inputs, then submit it against hidden test cases. You can ask the AI tutor for a hint and use your submission history to decide what to practise next.

## Features

- **Code editor** — Run C, C++, Java, JavaScript and Python solutions with Judge0. Check verdicts for failed tests, compilation errors and timeouts.
- **AI tutor** — Ask about an approach, review a solution or analyse its time and space complexity. Requires a configured Groq API key.
- **Mock interviews** — Choose a company and a time limit, then work through a set of interview problems.
- **Progress dashboard** — Review topic accuracy, practice streaks and recent submissions.
- **Admin panel** — Manage problems, test cases and users.

Problem practice and dashboard access are free. Payments are disabled.

## How it works

| Component | Technology | Role |
| --- | --- | --- |
| `frontend/` | React, Vite | Problem browser, editor and dashboard |
| `backend/` | Node.js, Express, Mongoose | Authentication, submissions and AI requests |
| `admin/` | React, Vite | Problem and user management |
| Database | MongoDB | Stores users, problems and submissions |
| Code execution | Judge0, Docker | Runs submitted code and returns results |
| AI assistance | Groq API | Connects the tutor to a configured model such as Llama |

## Run locally

Install Node.js with npm and have a MongoDB connection ready. For code execution, start a separate Judge0 instance using Docker Compose or use an existing Judge0 service.

### 1. Install dependencies

For a fresh checkout using GitHub SSH access, run the following commands. If you already have CompileX, start in the project root and skip the first two lines.

```bash
git clone git@github.com:gogijawanda/CompileX.git
cd CompileX
npm --prefix backend install
npm --prefix frontend install
npm --prefix admin install
```

### 2. Configure the environment

On Ubuntu, these commands preserve any existing local configuration.

```bash
cp -n backend/.env.example backend/.env
cp -n frontend/.env.example frontend/.env
```

Set the following values in `backend/.env`. Replace the placeholders with your own credentials.

```dotenv
PORT=5000
MONGODB_URI=<your MongoDB connection string>
JWT_SECRET=<a random secret>
REFRESH_TOKEN_SECRET=<a different random secret>
FRONTEND_URL=http://localhost:5173
ADMIN_URL=http://localhost:5174
JUDGE0_URL=http://localhost:2358
```

For AI assistance, set `GROQ_API_KEY` in `backend/.env`. To select a model, set `GROQ_MODEL` to an available model ID. For email verification, configure the email provider settings in the backend template.

In `frontend/.env`, set `VITE_API_URL=http://localhost:5000`. Configure the Firebase variables if you use Firebase sign-in.

Keep private credentials in the backend environment. Commit only placeholder values in example files.

### 3. Start the applications

Run each command in a separate terminal from the CompileX project root.

| Application | Command | Local address |
| --- | --- | --- |
| API | `npm --prefix backend run dev` | http://localhost:5000 |
| Student app | `npm --prefix frontend run dev` | http://localhost:5173 |
| Admin panel | `npm --prefix admin run dev` | http://localhost:5174 |

Wait for the API to connect to MongoDB, then open the student app. With a new database, an administrator needs to add problems and test cases before users can practise.

### 4. Check code execution

For a local Judge0 instance, run `curl http://localhost:2358/languages`. A list of languages confirms that the API is reachable. If the connection is refused, check that Judge0 is running and that its address matches `JUDGE0_URL`.

## Maintainer

Gurwinder Singh · [@gogijawanda](https://github.com/gogijawanda)
