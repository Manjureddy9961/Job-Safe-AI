import { $, el, api, sb, logout, requireSession } from './core.js';
const ses = await requireSession(); let me; try { me = await api('/me'); } catch { }
$('#who').textContent = me?.name || ses.user.email; $('#out').onclick = logout;
function activateSection(sectionId) {
  document.querySelectorAll('.dashboard-nav button').forEach(button => button.classList.toggle('on', button.dataset.s === sectionId));
  document.querySelectorAll('section.p').forEach(section => section.classList.toggle('on', section.id === sectionId));
  if (sectionId === 'hist') loadHist();
  if (sectionId === 'analytics') loadAnalytics();
  if (sectionId === 'rep') loadCommunity();
}
document.querySelectorAll('button[data-s]').forEach(button => button.addEventListener('click', () => activateSection(button.dataset.s)));
const requestedMode = new URLSearchParams(location.search).get('mode');
const modeTabs = new Map([['job', 'job'], ['company', 'company'], ['url', 'url'], ['upload', 'upload'], ['analysis', 'analytics'], ['chat', 'chat'], ['history', 'hist'], ['community', 'rep'], ['about', 'about']]);
const requestedSection = modeTabs.get(requestedMode);
if (requestedSection) activateSection(requestedSection);
const col = value => { const score = Math.max(0, Math.min(100, Number(value) || 0)); if (score <= 30) return '#22c55e'; if (score >= 75) return '#ff0000'; return `hsl(${120 - (score - 30) / 45 * 120} 90% 48%)`; };
function show(box, r) { box.replaceChildren(); const g = el('div', null, 'gauge'); g.style.setProperty('--v', r.score); g.style.setProperty('--c', col(r.score)); g.append(el('span', r.score + '%')); box.append(g, el('h3', r.level));
  for (const [t, arr] of [['Suspicious indicators', r.suspicious || r.flags], ['Positive indicators', r.positive], ['Recommendations', r.recommendations]]) if (arr?.length) { box.append(el('b', t)); const ul = el('ul'); arr.forEach(x => ul.append(el('li', x))); box.append(ul); }
  const n = r.disclaimer || r.limitations; if (n) box.append(el('p', n, 'muted')); }
const run = (btn, out, fn) => { btn.onclick = async () => { btn.disabled = true; out.replaceChildren(el('p', 'Analysing…', 'muted')); try { show(out, await fn()); } catch (e) { out.replaceChildren(el('p', e.message, 'err')); } btn.disabled = false; }; };
run($('#j_go'), $('#j_out'), () => api('/analyze/job', 'POST', { role: $('#j_role').value, company: $('#j_co').value, description: $('#j_desc').value, salary: $('#j_sal').value, experience: $('#j_exp').value, url: $('#j_url').value, email: $('#j_em').value }));
run($('#c_go'), $('#c_out'), () => api('/verify/company', 'POST', { name: $('#c_n').value, website: $('#c_w').value, email: $('#c_e').value }));
run($('#u_go'), $('#u_out'), () => api('/scan/url', 'POST', { url: $('#u_in').value }));
const log = $('#log'); const add = (t, c) => { log.append(el('div', t, c)); log.scrollTop = 1e6; };
add('Hi! Ask me anything about fake job offers.', 'a');
$('#c_send').onclick = async () => { const m = $('#c_in').value.trim(); if (!m) return; $('#c_in').value = ''; add(m, 'u'); add('typing…', 'a'); const t = log.lastChild;
  try { t.textContent = (await api('/chat', 'POST', { message: m })).reply; } catch (e) { t.textContent = e.message; } };
$('#c_clr').onclick = () => log.replaceChildren();
async function loadHist() { const t = $('#h_t'); t.replaceChildren(); try { const history = await api('/history');
  if (!history.length) { const tbody = el('tbody'), row = el('tr'); row.append(el('td', 'No saved checks yet.')); tbody.append(row); t.append(tbody); return; }
  const head = el('tr'); ['Check type', 'Risk score', 'Date'].forEach(x => head.append(el('th', x))); const thead = el('thead'); thead.append(head); const tbody = el('tbody');
  for (const h of history) { const tr = el('tr'); [h.type.replace('_', ' '), h.score + '% – ' + (h.level || ''), new Date(h.created_at).toLocaleString()].forEach(x => tr.append(el('td', x))); tbody.append(tr); }
  t.append(thead, tbody);
} catch (e) { const tbody = el('tbody'), row = el('tr'); row.append(el('td', e.message)); tbody.append(row); t.append(tbody); } }
async function loadAnalytics() {
  const chart = $('#analytics-chart'); chart.replaceChildren(el('p', 'Loading your recent check summary…', 'muted'));
  try {
    const history = await api('/history');
    const counts = { low: 0, medium: 0, high: 0 };
    history.forEach(item => { const score = Number(item.score); if (score <= 30) counts.low++; else if (score <= 60) counts.medium++; else counts.high++; });
    $('#analytics-total').textContent = history.length;
    $('#analytics-low').textContent = counts.low;
    $('#analytics-medium').textContent = counts.medium;
    $('#analytics-high').textContent = counts.high;
    chart.replaceChildren();
    if (!history.length) { chart.append(el('p', 'Your saved checks will appear here after your first analysis.', 'analytics-empty')); return; }
    const total = history.length;
    for (const [label, key, tone] of [['Lower risk', 'low', ''], ['Review carefully', 'medium', 'medium'], ['Higher risk', 'high', 'high']]) {
      const row = el('div', null, 'analytics-row'), track = el('div', null, 'analytics-track'), fill = el('div', null, `analytics-fill ${tone}`);
      fill.style.width = `${counts[key] / total * 100}%`; track.append(fill); row.append(el('span', label), track, el('b', counts[key])); chart.append(row);
    }
  } catch (error) { chart.replaceChildren(el('p', error.message, 'err')); }
}
async function loadCommunity() {
  const feed = $('#r_feed'); feed.replaceChildren(el('p', 'Loading community reports…', 'muted'));
  try {
    const reports = await api('/community'); feed.replaceChildren();
    if (!reports.length) { feed.append(el('p', 'No community reports yet.', 'muted')); return; }
    for (const report of reports) {
      const card = el('article', null, 'dashboard-panel community-report');
      const header = el('div', null, 'community-report-header');
      const heading = el('div'); heading.append(el('h4', report.target), el('small', new Date(report.created_at).toLocaleString()));
      const status = el('span', report.status === 'approved' ? 'Reviewed' : 'Pending review', `report-status ${report.status === 'approved' ? 'reviewed' : ''}`);
      const dismiss = el('button', 'Delete this notification', 'outline-action community-dismiss'); dismiss.type = 'button';
      dismiss.onclick = async () => { dismiss.disabled = true; try { await api(`/community/${encodeURIComponent(report.id)}`, 'DELETE'); card.remove(); if (!feed.querySelector('.community-report')) feed.append(el('p', 'No community reports yet.', 'muted')); } catch (error) { dismiss.disabled = false; $('#r_m').textContent = error.message; $('#r_m').className = 'msg err'; } };
      header.append(heading, status); card.append(header, el('p', report.description, 'community-report-description'), dismiss); feed.append(card);
    }
  } catch (error) { feed.replaceChildren(el('p', error.message, 'err')); }
}
$('#r_refresh').onclick = loadCommunity;
$('#r_go').onclick = async () => {
  const button = $('#r_go'); const target = $('#r_t').value.trim(), description = $('#r_d').value.trim();
  if (!target || !description) { $('#r_m').textContent = 'Enter a company or job link and describe what happened.'; $('#r_m').className = 'msg err'; return; }
  button.disabled = true;
  try { const r = await api('/community', 'POST', { target, description }); $('#r_m').textContent = r.note; $('#r_m').className = 'msg ok'; $('#r_t').value = ''; $('#r_d').value = ''; await loadCommunity(); }
  catch (e) { $('#r_m').textContent = e.message; $('#r_m').className = 'msg err'; }
  finally { button.disabled = false; }
};
