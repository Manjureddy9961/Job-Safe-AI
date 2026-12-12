const express = require('express'); const helmet = require('helmet'); const rateLimit = require('express-rate-limit');
const app = express(); app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'], styleSrc: ["'self'", "'unsafe-inline'"], connectSrc: ["'self'", 'https://cdn.jsdelivr.net', 'https://zyieafxwalbfkwntcmql.supabase.co', 'wss://zyieafxwalbfkwntcmql.supabase.co'], imgSrc: ["'self'", 'data:'] } } }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', rateLimit({ windowMs: 60000, limit: 60, standardHeaders: true }));
// Bearer-token auth (no cookies) => not vulnerable to CSRF.
app.use('/api', require('./routes'));
app.use((e, q, res, n) => res.status(500).json({ error: 'Server error' }));
module.exports = app;
