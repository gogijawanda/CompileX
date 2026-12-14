import 'dotenv/config';
import express    from 'express';
import cors       from 'cors';
import mongoose   from 'mongoose';
import cookieParser from 'cookie-parser';
import dns from 'node:dns';

import problemsRouter    from './routes/problems.js';
import usersRouter, { cleanupUnverifiedAccounts } from './routes/users.js';
import submissionsRouter from './routes/submissions.js';
import aiRouter          from './routes/ai.js';
import User    from './models/User.js';
import Problem from './models/Problem.js';

const app  = express();
const PORT = process.env.PORT || 5000;

app.set('trust proxy', 1);

// Some Windows setups point Node's resolver at a local DNS proxy that refuses
// Atlas SRV queries. Use Google's public resolvers only for that known case.
// Otherwise preserve the operating system's configured DNS servers.
const dnsServers = dns.getServers();
if (dnsServers.length === 1 && dnsServers[0] === '127.0.0.1') {
  dns.setServers(['8.8.8.8', '8.8.4.4']);
  console.warn('Node DNS is configured to use 127.0.0.1; using Google Public DNS for MongoDB Atlas SRV discovery.');
}




const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

const corsOptions = {
  origin: (origin, cb) => {

    if (!origin) return cb(null, true);
    if (
      origin.startsWith('http://localhost') ||
      origin.startsWith('http://127.0.0.1') ||
      origin.startsWith('file://') ||
      allowedOrigins.includes(origin) ||
      origin === process.env.ADMIN_URL
    ) return cb(null, true);
     console.error('CORS blocked origin:', origin);
    cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

// Payments are intentionally disabled for the free CompileX project.

app.options('*', cors(corsOptions));
app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());


app.get('/',       (_, res) => res.json({ name: 'CompileX API', version: '1.0.0', status: 'running', time: new Date() }));
app.get('/api/health', (_, res) => res.json({ status: 'ok', time: new Date() }));



app.use('/api/problems',    problemsRouter);
app.use('/api/users',       usersRouter);
app.use('/api/submissions', submissionsRouter);
app.use('/api/ai',          aiRouter);

app.use((req, res) => res.status(404).json({ error: `Route ${req.method} ${req.path} not found` }));


const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
  console.error('MONGODB_URI is missing. Add your existing MongoDB Atlas connection string to backend/.env.');
  process.exit(1);
}

mongoose.connect(mongoUri, { dbName: 'compileX', serverSelectionTimeoutMS: 10000 })
  .then(async () => {
    console.log(' MongoDB connected');
    try {
      await User.syncIndexes();
      await Problem.syncIndexes();
    } catch (e) {
      console.warn('  Index sync warning:', e.message);
    }


    await cleanupUnverifiedAccounts();
    setInterval(cleanupUnverifiedAccounts, 6 * 60 * 60 * 1000);


    const startListening = (attempts = 0) => {
      const srv = app.listen(PORT, () => console.log(` CompileX API  http://localhost:${PORT}`));
      srv.on('error', (err) => {
        if (err.code === 'EADDRINUSE' && attempts < 10) {
          console.warn(`Port ${PORT} in TIME_WAIT or busy; retrying in 2s (attempt ${attempts + 1}/10)...`);
          setTimeout(() => startListening(attempts + 1), 2000);
        } else if (err.code === 'EADDRINUSE') {
          console.error(`Port ${PORT} is already in use after retries. Kill the existing process and try again.`);
          process.exit(1);
        }
      });
    };
    startListening();
  })
  .catch(err => {
    console.error('MongoDB connection failed:', err.message);
    const serverErrors = err.reason?.servers;
    if (serverErrors instanceof Map) {
      for (const [host, server] of serverErrors) {
        const cause = server.error;
        if (cause) {
          console.error(`MongoDB host ${host} failed (${cause.name || 'Error'}${cause.code ? `, ${cause.code}` : ''}): ${cause.message}`);
        }
      }
    }
    if (err.name === 'MongooseServerSelectionError' || err.name === 'MongoNetworkError') {
      console.error('Check Atlas Network Access (allow this computer’s current public IP), confirm the cluster is running, and verify your network permits DNS and outbound TLS to Atlas.');
    } else if (err.name === 'MongoParseError' || err.name === 'MongoInvalidArgumentError') {
      console.error('Check the MONGODB_URI format. Do not include quotes around its value; URL-encode reserved characters in the database username/password.');
    } else if (err.code === 18 || /authentication failed/i.test(err.message)) {
      console.error('Atlas rejected database authentication. Check the Database Access username/password and URL-encode reserved password characters.');
    }
    process.exit(1);
  });

export default app;
