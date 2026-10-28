# CompileX backend and Atlas troubleshooting

## What the signup message means

The frontend sends signup requests to `http://localhost:5000/api/users/register`. The backend connects to MongoDB before it starts listening on port 5000. If MongoDB connection fails, the backend exits and the browser reports that it cannot reach the backend. The signup form is not the source of the current failure.

## Findings from this checkout

- The backend reads `MONGODB_URI` from `backend/.env`. The local check confirmed it is an Atlas `mongodb+srv://` URI for `clusterx1.hwktokp.mongodb.net`; credentials were not printed. The URI has no database path, so the backend selects the existing `compileX` database in code. Database-name casing matters here.
- Node's configured resolver is `127.0.0.1`. A fallback is in the backend startup code for this specific resolver configuration. The provided diagnostics show Google DNS can resolve the Atlas SRV record and TCP connects to the three Atlas hosts.
- MongoDB's TLS handshake then fails with `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` (TLS alert 80). A direct Node TLS handshake also failed, so this is not explained by the Mongoose connection options alone. TCP reachability does not establish that the TLS handshake or MongoDB connection succeeds.
- The backend has not connected successfully, so it does not open port 5000. The health page and signup request will continue to fail until the Atlas/TLS connection succeeds.
- Atlas was signed out in the browser during this inspection. The cluster's running state and Network Access IP allowlist could not be verified from the repository.

## Next actions

1. Sign in to MongoDB Atlas directly at [cloud.mongodb.com](https://cloud.mongodb.com), open the project and cluster for `clusterx1.hwktokp.mongodb.net`, and verify the cluster is running.
2. In **Security → Network Access**, confirm the current public IP address is allowed. Add only your current IP as a `/32` entry if it is missing; do not use `0.0.0.0/0` as a troubleshooting shortcut.
3. Retry the backend once. If the SRV lookup succeeds but TLS still returns alert 80, connect the computer to a mobile hotspot and retry once. If that works, the original network or its DNS/TLS filtering is causing the failure; ask that network's administrator to allow outbound TLS to MongoDB Atlas on port 27017. If it also fails on the hotspot, check the Atlas cluster status and IP allowlist again.

Do not disable TLS or certificate validation. Do not share `backend/.env` or paste the connection URI into a chat or screenshot.

## Start the backend

Open PowerShell and run:

```powershell
cd C:\Projects\CodeforgeAI\backend
npm run dev
```

Success requires both `MongoDB connected` and `CompileX API http://localhost:5000` in the terminal. Then open [http://localhost:5000/api/health](http://localhost:5000/api/health); it should return `{"status":"ok",...}`. Only after that should you retry signup at the frontend.
