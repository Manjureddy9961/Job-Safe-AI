const r = require('express').Router(); const db = require('../config/supabase');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { analyzeText } = require('../services/analyzer'); const { scanUrl } = require('../services/urlScanner');
const { reviewJobPost } = require('../services/aiJobReview');
const { reviewJobPostLocally } = require('../services/smartReview');
const { checkOfficialLinkEvidence } = require('../services/officialLinkCheck');
const s = (v, n = 5000) => String(v ?? '').slice(0, n);
r.get('/config', (q, res) => res.json({ url: process.env.SUPABASE_URL, anonKey: process.env.SUPABASE_ANON_KEY }));
r.get('/me', requireAuth, (q, res) => res.json(q.user));
const save = (table, user_id, input, out) => db.from(table).insert({ user_id, input, score: out.score, level: out.level || null, result: out });

r.post('/analyze/job', requireAuth, async (q, res) => {
  const b = q.body || {}; const input = { role: s(b.role, 200), company: s(b.company, 200), description: s(b.description, 15000), salary: s(b.salary, 20), experience: s(b.experience, 5), url: s(b.url, 500), email: s(b.email, 200), officialWebsite: s(b.officialWebsite, 500) };
  if (input.description.length < 20) return res.status(400).json({ error: 'Description too short' });
  const out = analyzeText(`${input.role} ${input.company} ${input.description} ${input.url} ${input.email}`, input);
  out.smartReview = reviewJobPostLocally(input);
  out.aiReview = await reviewJobPost({ role: input.role, company: input.company, description: input.description });
  const attemptScan = async url => {
    if (!url.trim()) return null;
    try { return await scanUrl(url, { company: input.company }); }
    catch { return { status: 'not_scanned', message: 'This URL could not be scanned. Check that it is a valid public http or https URL.' }; }
  };
  const [jobScan, officialSiteScan] = await Promise.all([attemptScan(input.url), attemptScan(input.officialWebsite)]);
  if (jobScan) out.linkCheck = jobScan;
  out.officialLinkCheck = checkOfficialLinkEvidence({ officialWebsite: input.officialWebsite, contactEmail: input.email, jobUrl: input.url, officialSiteScan, jobScan });
  if (officialSiteScan?.hiringLinks?.length) out.officialLinkCheck.hiringLinks = officialSiteScan.hiringLinks;
  await save('job_analyses', q.user.id, input, out); res.json(out);
});
r.post('/scan/url', requireAuth, async (q, res) => {
  try { const out = await scanUrl(s(q.body?.url, 2000)); out.level = out.score <= 30 ? 'Low Risk' : out.score <= 60 ? 'Moderate Risk' : out.score <= 80 ? 'High Risk' : 'Critical Risk';
    await save('url_scans', q.user.id, { url: out.url }, out); res.json(out);
  } catch (e) { res.status(400).json({ error: e.message }); }
});
r.post('/verify/company', requireAuth, async (q, res) => {
  const site = s(q.body?.website, 500), email = s(q.body?.email, 200), name = s(q.body?.name, 200); const flags = []; let score = 0;
  try { const u = new URL(site); if (u.protocol !== 'https:') { score += 20; flags.push('Website not HTTPS'); }
    if (email.includes('@') && !email.toLowerCase().endsWith('@' + u.hostname.replace(/^www\./, ''))) { score += 25; flags.push('Email domain does not match website'); } }
  catch { score += 30; flags.push('Invalid website URL'); }
  const out = { score, level: score <= 30 ? 'Low Risk' : score <= 60 ? 'Moderate Risk' : 'High Risk', flags, limitations: 'No authoritative registry lookup performed; this does NOT confirm the company is officially verified.' };
  await save('company_verifications', q.user.id, { name, site, email }, out); res.json(out);
});
r.get('/history', requireAuth, async (q, res) => {
  const t = ['job_analyses', 'company_verifications', 'url_scans']; const rows = [];
  for (const k of t) { const { data } = await db.from(k).select('id,score,level,input,created_at').eq('user_id', q.user.id).order('created_at', { ascending: false }).limit(50); (data || []).forEach(x => rows.push({ ...x, type: k })); }
  res.json(rows.sort((a, b) => b.created_at.localeCompare(a.created_at)));
});
r.post('/chat', requireAuth, async (q, res) => {
  const msg = s(q.body?.message, 2000); if (!msg) return res.status(400).json({ error: 'Empty message' }); let reply;
  if (process.env.AI_API_KEY) { try {
    const a = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'x-api-key': process.env.AI_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-sonnet-4-6', max_tokens: 600, system: 'You are JobShield AI, an assistant that only answers about recruitment scams, fake job offers, company verification, suspicious emails and safe job hunting. Be concise.', messages: [{ role: 'user', content: msg }] }) });
    const j = await a.json(); reply = j.content?.[0]?.text; } catch {} }
  reply = reply || (process.env.AI_API_KEY
    ? 'The AI assistant is temporarily unavailable. Never pay fees for a job, verify the recruiter on the official company site, and never share Aadhaar/bank/OTP details before a verified offer letter.'
    : 'The AI assistant is not configured. Never pay fees for a job, verify the recruiter on the official company site, and never share Aadhaar/bank/OTP details before a verified offer letter.');
  await db.from('chat_history').insert([{ user_id: q.user.id, role: 'user', content: msg }, { user_id: q.user.id, role: 'assistant', content: reply }]); res.json({ reply });
});
r.post('/community', requireAuth, async (q, res) => {
  const b = q.body || {}; const target = s(b.target, 300).trim(), description = s(b.description, 3000).trim();
  if (!target || !description) return res.status(400).json({ error: 'Company or job link and report details are required.' });
  const { error } = await db.from('community_reports').insert({ user_id: q.user.id, target, description });
  res.status(error ? 400 : 201).json(error ? { error: error.message } : { ok: true, note: 'Submitted as an unverified allegation pending moderation.' });
});
r.get('/community', requireAuth, async (q, res) => {
  const [{ data: reports, error: reportsError }, { data: hidden, error: hiddenError }] = await Promise.all([
    db.from('community_reports').select('id,target,description,status,created_at').neq('status', 'rejected').order('created_at', { ascending: false }).limit(100),
    db.from('community_report_dismissals').select('report_id').eq('user_id', q.user.id)
  ]);
  if (reportsError || hiddenError) return res.status(500).json({ error: 'Unable to load community reports.' });
  const dismissed = new Set((hidden || []).map(row => row.report_id));
  res.json((reports || []).filter(report => !dismissed.has(report.id)));
});
r.delete('/community/:id', requireAuth, async (q, res) => {
  const { data: report, error: reportError } = await db.from('community_reports').select('id').eq('id', q.params.id).maybeSingle();
  if (reportError || !report) return res.status(404).json({ error: 'Report not found.' });
  const { error } = await db.from('community_report_dismissals').upsert({ user_id: q.user.id, report_id: report.id }, { onConflict: 'user_id,report_id', ignoreDuplicates: true });
  if (error) return res.status(500).json({ error: 'Unable to dismiss this report.' });
  res.json({ ok: true });
});

// ---- Admin (server-side role check on every route) ----
const A = [requireAuth, requireAdmin]; const log = (id, action, target, meta) => db.from('admin_logs').insert({ admin_id: id, action, target, meta });
r.get('/admin/stats', A, async (q, res) => {
  const c = async (t, f) => { let x = db.from(t).select('*', { count: 'exact', head: true }); if (f) x = f(x); return (await x).count || 0; };
  res.json({ users: await c('profiles'), active: await c('profiles', x => x.eq('status', 'active')), suspended: await c('profiles', x => x.eq('status', 'suspended')),
    jobAnalyses: await c('job_analyses'), safe: await c('job_analyses', x => x.lte('score', 30)), suspicious: await c('job_analyses', x => x.gt('score', 30)),
    companyChecks: await c('company_verifications'), urlScans: await c('url_scans'), reports: await c('community_reports') });
});
r.get('/admin/users', A, async (q, res) => {
  let x = db.from('profiles').select('id,full_name,email,status,created_at').order('created_at', { ascending: false }).limit(200);
  const term = s(q.query.q, 80).replace(/[%,()]/g, ''); if (term) x = x.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
  const { data } = await x; res.json(data || []);
});
r.patch('/admin/users/:id/status', A, async (q, res) => {
  const st = q.body?.status; if (!['active', 'suspended', 'inactive'].includes(st)) return res.status(400).json({ error: 'Bad status' });
  if (q.params.id === q.user.id) return res.status(400).json({ error: 'Cannot change your own status' });
  await db.from('profiles').update({ status: st }).eq('id', q.params.id);
  await db.auth.admin.updateUserById(q.params.id, { ban_duration: st === 'active' ? 'none' : '876000h' }); // blocks login + refresh
  await log(q.user.id, 'set_status', q.params.id, { status: st }); res.json({ ok: true });
});
r.patch('/admin/users/:id/role', A, async (q, res) => {
  const role = q.body?.role; if (!['user', 'admin'].includes(role) || q.params.id === q.user.id) return res.status(400).json({ error: 'Invalid' });
  await db.from('user_roles').upsert({ user_id: q.params.id, role }); await log(q.user.id, 'set_role', q.params.id, { role }); res.json({ ok: true });
});
r.get('/admin/reports', A, async (q, res) => res.json((await db.from('community_reports').select('*').order('created_at', { ascending: false }).limit(100)).data || []));
r.patch('/admin/reports/:id', A, async (q, res) => { const st = q.body?.status; if (!['approved', 'rejected', 'pending'].includes(st)) return res.status(400).json({ error: 'Bad status' });
  await db.from('community_reports').update({ status: st }).eq('id', q.params.id); await log(q.user.id, 'moderate_report', q.params.id, { status: st }); res.json({ ok: true }); });
r.get('/admin/logs', A, async (q, res) => res.json((await db.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(100)).data || []));
module.exports = r;
