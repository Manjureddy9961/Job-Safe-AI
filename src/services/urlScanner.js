const dns = require('dns').promises; const net = require('net'); const http = require('http'); const https = require('https');
const { analyzeText, identifyJobSource } = require('./analyzer');
function isNonPublicAddress(ip) {
  if (net.isIPv4(ip)) {
    const [a, b, c] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 0 && c === 0) ||
      (a === 192 && b === 0 && c === 2) || (a === 192 && b === 88 && c === 99) ||
      (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113);
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase().split('%')[0];
    const mapped = normalized.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
    if (mapped) return isNonPublicAddress(mapped[1]);
    const words = normalized.split(':');
    const first = Number.parseInt(words[0] || '0', 16);
    const second = Number.parseInt(words[1] || '0', 16);
    // Permit only global-unicast space; exclude transition and documentation ranges.
    return first < 0x2000 || first >= 0x4000 ||
      (first === 0x2001 && (second <= 0x01ff || second === 0x0db8)) || first === 0x2002;
  }
  return true;
}
async function assertPublic(host) {
  const hostname = host.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) throw new Error('Blocked host');
  const addrs = net.isIP(hostname) ? [{ address: hostname, family: net.isIP(hostname) }] : await dns.lookup(hostname, { all: true, verbatim: true });
  if (!addrs.length || addrs.some(a => isNonPublicAddress(a.address))) throw new Error('Blocked address');
  return { hostname, addrs };
}
async function requestPinned(url, resolved) {
  const transport = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const req = transport.get(url, {
      headers: { 'User-Agent': 'JobShieldAI-Scanner/1.0', 'Accept-Encoding': 'identity' },
      lookup(hostname, options, callback) {
        if (hostname.toLowerCase().replace(/\.$/, '') !== resolved.hostname) return callback(new Error('Host changed during lookup'));
        const address = resolved.addrs[0];
        if (options?.all) return callback(null, [{ address: address.address, family: address.family }]);
        callback(null, address.address, address.family);
      },
      timeout: 6000,
    }, resolve);
    req.on('timeout', () => req.destroy(new Error('Request timed out')));
    req.on('error', reject);
  });
}
async function fetchSafe(start) {
  let url = start;
  for (let i = 0; i <= 3; i++) {
    const u = new URL(url); if (!/^https?:$/.test(u.protocol)) throw new Error('Only http/https allowed');
    if (u.username || u.password) throw new Error('URLs with embedded credentials are not allowed');
    const resolved = await assertPublic(u.hostname);
    const r = await requestPinned(u, resolved);
    if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.destroy(); url = new URL(r.headers.location, u).href; continue; }
    let body = '', size = 0;
    for await (const chunk of r) { size += chunk.length; body += chunk.toString('utf8'); if (size >= 200000) { r.destroy(); break; } }
    return { finalUrl: url, status: r.statusCode, body: body.slice(0, 200000), hops: i };
  }
  throw new Error('Too many redirects');
}
function extractHiringLinks(html, baseUrl) {
  const links = [];
  const anchors = String(html || '').matchAll(/<a\b[^>]*href\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a\s*>/gi);
  for (const match of anchors) {
    const rawHref = match[2].replace(/&amp;/gi, '&').trim();
    const label = match[3].replace(/<[^>]+>/g, ' ').replace(/&amp;/gi, '&').replace(/\s+/g, ' ').trim().slice(0, 100);
    if (!/(job|career|recruit|vacanc|opening|apply)/i.test(`${rawHref} ${label}`)) continue;
    try {
      const link = new URL(rawHref, baseUrl);
      if (!['http:', 'https:'].includes(link.protocol) || link.username || link.password) continue;
      links.push({ url: link.href, label: label || 'Job or careers link' });
      if (links.length === 20) break;
    } catch { /* Skip malformed links found in untrusted page markup. */ }
  }
  return links;
}
async function safeBrowsing(url) {
  const key = process.env.URL_REPUTATION_API_KEY; if (!key) return null;
  try {
    const r = await fetch('https://safebrowsing.googleapis.com/v4/threatMatches:find?key=' + key, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ client: { clientId: 'jobshieldai', clientVersion: '1.0' }, threatInfo: { threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING'], platformTypes: ['ANY_PLATFORM'], threatEntryTypes: ['URL'], threatEntries: [{ url }] } }) });
    const j = await r.json(); return !!(j.matches && j.matches.length);
  } catch { return null; }
}
async function scanUrl(input, options = {}) {
  let u; try { u = new URL(input); } catch { throw new Error('Invalid URL'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only http/https URLs can be scanned');
  if (u.username || u.password) throw new Error('URLs with embedded credentials are not allowed');
  const flags = []; let score = 0; const add = (w, m) => { score += w; flags.push(m); };
  if (u.protocol !== 'https:') add(20, 'Not using HTTPS');
  if (net.isIP(u.hostname)) add(25, 'Host is a raw IP address');
  if (u.hostname.startsWith('xn--') || u.hostname.includes('.xn--')) add(20, 'Punycode (look-alike) domain');
  if (u.hostname.split('.').length > 4) add(10, 'Many subdomains');
  if (/\.(xyz|top|click|work|info|buzz|tk|ml|ga|cf|gq)$/i.test(u.hostname)) add(15, 'Low-reputation TLD');
  if (/(careers?|jobs?|hiring|recruit).*(-|\d)/i.test(u.hostname) && !/\.(com|in|org)$/i.test(u.hostname)) add(8, 'Job-themed look-alike domain');
  let page = null, content = { suspicious: [] }, companyEvidence = null, hiringLinks = [];
  try { page = await fetchSafe(u.href); if (page.hops > 1) add(8, 'Multiple redirects');
    const pageText = page.body.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ').replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').replace(/\s+/g, ' ').trim();
    content = analyzeText(pageText); score += Math.round(content.score * 0.6); if (/type=["']?password/i.test(page.body)) add(12, 'Page contains a password field');
    hiringLinks = extractHiringLinks(page.body, page.finalUrl);
    const company = String(options.company || '').toLowerCase().replace(/&amp;/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
    if (company) {
      const normalizedPage = pageText.toLowerCase().replace(/&amp;/g, 'and').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
      const present = ` ${normalizedPage} `.includes(` ${company} `);
      companyEvidence = { status: present ? 'name_found_on_page' : 'name_not_found_on_page', note: present ? 'The supplied company name appears in fetched page text. This is self-published content, not independent company verification.' : 'The supplied company name was not found in fetched page text. This alone does not establish fraud.' };
    }
  } catch (e) { flags.push('Could not fetch page: ' + e.message); }
  const sb = await safeBrowsing(u.href); if (sb === true) add(60, 'Flagged by Google Safe Browsing'); if (sb === null) flags.push('Reputation service not configured/unavailable');
  score = Math.min(100, score);
  return { url: u.href, finalUrl: page?.finalUrl, pageFetch: { status: page ? 'fetched' : 'unavailable', httpStatus: page?.status || null }, source: identifyJobSource(u.href), finalSource: page ? identifyJobSource(page.finalUrl) : null, companyEvidence, hiringLinks,
    score, flags, contentFlags: content.suspicious, disclaimer: 'Estimate only; platform and page-text checks do not verify the employer or prove a link is safe.' };
}
module.exports = { scanUrl, isNonPublicAddress, assertPublic, extractHiringLinks };
