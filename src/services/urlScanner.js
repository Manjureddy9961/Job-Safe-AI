const dns = require('dns').promises; const net = require('net');
const { analyzeText } = require('./analyzer');
function isPrivate(ip) {
  if (net.isIPv6(ip)) return /^(::1|::$|fc|fd|fe80|::ffff:(10|127|192\.168|172\.(1[6-9]|2\d|3[01])|169\.254))/i.test(ip);
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}
async function assertPublic(host) {
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('Blocked host');
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some(a => isPrivate(a.address))) throw new Error('Blocked address');
}
async function fetchSafe(start) {
  let url = start;
  for (let i = 0; i <= 3; i++) {
    const u = new URL(url); if (!/^https?:$/.test(u.protocol)) throw new Error('Only http/https allowed');
    await assertPublic(u.hostname);
    const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'JobSafeAI-Scanner/1.0' } });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { url = new URL(r.headers.get('location'), u).href; continue; }
    let body = '', size = 0; const rd = r.body.getReader(); const dec = new TextDecoder();
    while (size < 200000) { const { done, value } = await rd.read(); if (done) break; size += value.length; body += dec.decode(value, { stream: true }); }
    rd.cancel().catch(() => {}); return { finalUrl: url, status: r.status, body: body.slice(0, 200000), hops: i };
  }
  throw new Error('Too many redirects');
}
async function safeBrowsing(url) {
  const key = process.env.URL_REPUTATION_API_KEY; if (!key) return null;
  try {
    const r = await fetch('https://safebrowsing.googleapis.com/v4/threatMatches:find?key=' + key, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ client: { clientId: 'jobsafe', clientVersion: '1.0' }, threatInfo: { threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING'], platformTypes: ['ANY_PLATFORM'], threatEntryTypes: ['URL'], threatEntries: [{ url }] } }) });
    const j = await r.json(); return !!(j.matches && j.matches.length);
  } catch { return null; }
}
async function scanUrl(input) {
  let u; try { u = new URL(input); } catch { throw new Error('Invalid URL'); }
  const flags = []; let score = 0; const add = (w, m) => { score += w; flags.push(m); };
  if (u.protocol !== 'https:') add(20, 'Not using HTTPS');
  if (net.isIP(u.hostname)) add(25, 'Host is a raw IP address');
  if (u.hostname.startsWith('xn--') || u.hostname.includes('.xn--')) add(20, 'Punycode (look-alike) domain');
  if (u.hostname.split('.').length > 4) add(10, 'Many subdomains');
  if (/\.(xyz|top|click|work|info|buzz|tk|ml|ga|cf|gq)$/i.test(u.hostname)) add(15, 'Low-reputation TLD');
  if (/(careers?|jobs?|hiring|recruit).*(-|\d)/i.test(u.hostname) && !/\.(com|in|org)$/i.test(u.hostname)) add(8, 'Job-themed look-alike domain');
  let page = null, content = { suspicious: [] };
  try { page = await fetchSafe(u.href); if (page.hops > 1) add(8, 'Multiple redirects');
    content = analyzeText(page.body.replace(/<[^>]+>/g, ' ')); score += Math.round(content.score * 0.6); if (/type=["']?password/i.test(page.body)) add(12, 'Page contains a password field');
  } catch (e) { flags.push('Could not fetch page: ' + e.message); }
  const sb = await safeBrowsing(u.href); if (sb === true) add(60, 'Flagged by Google Safe Browsing'); if (sb === null) flags.push('Reputation service not configured/unavailable');
  score = Math.min(100, score);
  return { url: u.href, finalUrl: page?.finalUrl, score, flags, contentFlags: content.suspicious, disclaimer: 'Estimate only; absence of flags is not proof of safety.' };
}
module.exports = { scanUrl };
