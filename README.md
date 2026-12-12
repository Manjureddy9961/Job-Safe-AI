# JobSafe AI – Recruitment Fraud Detection
Express (Vercel serverless) + Supabase (Auth, Postgres, RLS) + vanilla JS.

## Setup
1. Install Node 18+. `npm install`
2. Create a Supabase project. SQL Editor → run `supabase/schema.sql`, then `supabase/policies.sql`.
3. Auth → Providers: Email on. (Optionally disable "Confirm email" for quick local testing.)
4. `cp .env.example .env` and fill `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only). Optional: `AI_API_KEY` (Anthropic), `URL_REPUTATION_API_KEY` (Google Safe Browsing). Load env with `node --env-file=.env server.js` (Node 20+) or `npm run dev` after exporting vars.
5. Run: `` → http://localhost:3000

## Create the first admin (secure provisioning)
Register normally, then in Supabase SQL Editor:
```sql
update user_roles set role='admin' where user_id=(select id from auth.users where email='you@example.com');
```
Admin login: on index.html **press and hold the logo for 3 seconds** → admin modal. The gesture only opens the modal; the backend checks `user_roles` on every admin API call.

## Deploy
```
git init && git add . && git commit -m "JobSafe AI"
git remote add origin <your-repo-url> && git push -u origin main
```
Vercel → Import repo → add the env vars from `.env.example` (APP_URL = your Vercel URL) → Deploy. Add the Vercel URL under Supabase Auth → URL Configuration.

## API (all need `Authorization: Bearer <supabase token>`)
`GET /api/me`, `POST /api/analyze/job`, `POST /api/verify/company`, `POST /api/scan/url`, `POST /api/chat`, `POST /api/community`, `GET /api/history`; admin: `GET /api/admin/{stats,users,reports,logs}`, `PATCH /api/admin/users/:id/{status,role}`, `PATCH /api/admin/reports/:id`.

## Security notes
Roles live in `user_roles` (no user write policy). Suspension sets profile status + Supabase ban. RLS on every table. SSRF guard blocks private IPs/localhost, limits redirects/size/time (note: DNS-rebinding between check and fetch is not fully eliminated; for high assurance use an egress proxy). Output rendered via `textContent`. Rate limiting + Helmet CSP. Scores are heuristic estimates, not proof of fraud.

## Not implemented in this version
Upload scanner/OCR, duplnode --env-file=.env server.jsicate detection, analytics charts, separate per-feature pages, report export. Add them next phase-by-phase.
