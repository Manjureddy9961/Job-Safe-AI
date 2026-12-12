import { $, el, api, sb, logout, requireSession } from './core.js';
const ses = await requireSession(); let me; try { me = await api('/me'); } catch { }
$('#who').textContent = me?.name || ses.user.email; $('#out').onclick = logout;
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('section.p').forEach(s => s.classList.toggle('on', s.id === b.dataset.s)); if (b.dataset.s === 'hist') loadHist(); });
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
async function loadHist() { const t = $('#h_t'); t.replaceChildren(); try { for (const h of await api('/history')) { const tr = el('tr'); [h.type.replace('_', ' '), h.score + '% – ' + (h.level || ''), new Date(h.created_at).toLocaleString()].forEach(x => tr.append(el('td', x))); t.append(tr); } } catch (e) { t.append(el('tr', e.message)); } }
$('#r_go').onclick = async () => { try { const r = await api('/community', 'POST', { target: $('#r_t').value, description: $('#r_d').value }); $('#r_m').textContent = r.note; $('#r_m').className = 'msg ok'; } catch (e) { $('#r_m').textContent = e.message; $('#r_m').className = 'msg err'; } };
