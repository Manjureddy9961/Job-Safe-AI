import { $, el, api, sb, logout, requireSession } from './core.js';
const ses = await requireSession(); let me; try { me = await api('/me'); } catch { }
$('#who').textContent = me?.name || ses.user.email; $('#out').onclick = logout;
function activateSection(sectionId) {
  document.querySelectorAll('.dashboard-nav button').forEach(button => button.classList.toggle('on', button.dataset.s === sectionId));
  document.querySelectorAll('section.p').forEach(section => section.classList.toggle('on', section.id === sectionId));
  if (sectionId === 'hist') loadHist();
  if (sectionId === 'analytics') loadAnalytics();
}
document.querySelectorAll('button[data-s]').forEach(button => button.addEventListener('click', () => activateSection(button.dataset.s)));
const requestedMode = new URLSearchParams(location.search).get('mode');
const modeTabs = new Map([['job', 'job'], ['company', 'company'], ['url', 'url'], ['upload', 'upload'], ['analysis', 'analytics'], ['chat', 'chat'], ['history', 'hist'], ['community', 'rep'], ['about', 'about']]);
const requestedSection = modeTabs.get(requestedMode);
if (requestedSection) activateSection(requestedSection);
const col = v => v <= 30 ? '#2ecc8f' : v <= 60 ? '#ffc247' : '#ff5c7a';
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
$('#r_go').onclick = async () => { try { const r = await api('/community', 'POST', { target: $('#r_t').value, description: $('#r_d').value }); $('#r_m').textContent = r.note; $('#r_m').className = 'msg ok'; } catch (e) { $('#r_m').textContent = e.message; $('#r_m').className = 'msg err'; } };
