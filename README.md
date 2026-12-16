# JobShield AI – Recruitment Fraud Detection
Express (Vercel serverless) + Supabase (Auth, Postgres, RLS) + vanilla JS.

## Setup
1. Install Node 20+. `npm install`
2. Create a Supabase project. SQL Editor → run `supabase/schema.sql`, then `supabase/policies.sql`.
3. Auth → Providers: Email on. (Optionally disable "Confirm email" for quick local testing.)
4. Copy `.env.example` to `.env` and fill `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` (server only). Optional: set `AI_API_KEY` for Anthropic-powered job-post reviews and chatbot replies, and `URL_REPUTATION_API_KEY` for Google Safe Browsing. Never expose provider keys in browser code or commit `.env`.
5. Run `npm run dev` and open http://localhost:3000. Use `npm test` for automated tests. Run `npm run diagnose:supabase` only when you want to check Supabase connectivity and have configured the server credentials.

## Job-post analysis and company-site evidence
Job Verification always runs local, no-key smart analysis: it extracts common skills, experience/salary phrases, and bullet responsibilities; checks a posting-completeness checklist; flags selected risk phrases with their text context; and suggests questions to ask. This is transparent deterministic text analysis, not a generative AI model or salary benchmark. The numeric risk score is also rule-based.

If `AI_API_KEY` is configured, an additional Anthropic-generated narrative review is shown separately. It reviews only the user-supplied role/company labels and description, and its observations must quote text from the post; it does not browse the web or independently verify facts. Missing keys or provider outages are stated explicitly.

Optionally enter the company website you believe is official. The service safely fetches its public page, compares its host with the recruiter email and submitted job link, and looks for job/careers links on that page. It can report that a matching link was found on the supplied page, but cannot independently establish that the supplied site belongs to the real company. A domain or page-text match is evidence to review—not official verification. No search or registry API is used.

## Create the first admin (secure provisioning)
Register normally, then in Supabase SQL Editor:
```sql
update user_roles set role='admin' where user_id=(select id from auth.users where email='you@example.com');
```
Admin login: on index.html **press and hold the logo for 3 seconds** → admin modal. The gesture only opens the modal; the backend checks `user_roles` on every admin API call.

## Deploy
```
git init && git add . && git commit -m "JobShield AI"
git remote add origin <your-repo-url> && git push -u origin main
```
Vercel → Import repo → add the env vars from `.env.example` (APP_URL = your Vercel URL) → Deploy. Add the Vercel URL under Supabase Auth → URL Configuration.

## API (all need `Authorization: Bearer <supabase token>`)
`GET /api/me`, `POST /api/analyze/job`, `POST /api/verify/company`, `POST /api/scan/url`, `POST /api/chat`, `POST /api/community`, `GET /api/history`; admin: `GET /api/admin/{stats,users,reports,logs}`, `PATCH /api/admin/users/:id/{status,role}`, `PATCH /api/admin/reports/:id`.

## Security notes
Roles live in `user_roles` (no user write policy). Suspension sets profile status + Supabase ban. RLS on every table. SSRF guard blocks private/reserved IPs and localhost, pins requests to the resolved public address, and limits redirects/size/time; a controlled egress proxy remains preferable for high-assurance deployments. Output rendered via `textContent`. Rate limiting + Helmet CSP. Numeric scores are heuristic estimates, not proof of fraud.

## Not implemented in this version
Upload scanner/OCR, duplicate detection, and report export are not implemented yet.
