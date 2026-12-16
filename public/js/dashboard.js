import { $, el, api, sb, logout, requireSession } from './core.js';
const ses = await requireSession(); let me; try { me = await api('/me'); } catch { }
$('#who').textContent = me?.name || ses.user.email; $('#out').onclick = logout;
$('#welcome-name').textContent = (me?.name || ses.user.email.split('@')[0]).split(/\s+/)[0];
function activateSection(sectionId) {
  document.querySelectorAll('.dashboard-nav button').forEach(button => button.classList.toggle('on', button.dataset.s === sectionId));
  document.querySelectorAll('section.p').forEach(section => section.classList.toggle('on', section.id === sectionId));
  if (sectionId === 'home') loadDashboardOverview();
  if (sectionId === 'hist') loadHist();
  if (sectionId === 'analytics') loadAnalytics();
  if (sectionId === 'rep') loadCommunity();
}
document.querySelectorAll('button[data-s]').forEach(button => button.addEventListener('click', () => activateSection(button.dataset.s)));
const requestedMode = new URLSearchParams(location.search).get('mode');
const modeTabs = new Map([['home', 'home'], ['job', 'job'], ['company', 'company'], ['url', 'url'], ['upload', 'upload'], ['analysis', 'analytics'], ['chat', 'chat'], ['history', 'hist'], ['community', 'rep'], ['warnings', 'warnings'], ['about', 'about']]);
const requestedSection = modeTabs.get(requestedMode);
if (requestedSection) activateSection(requestedSection);
else loadDashboardOverview();
const col = value => { const score = Math.max(0, Math.min(100, Number(value) || 0)); if (score <= 30) return '#22c55e'; if (score >= 75) return '#ff0000'; return `hsl(${120 - (score - 30) / 45 * 120} 90% 48%)`; };
function show(box, r) { box.replaceChildren(); const g = el('div', null, 'gauge'); g.style.setProperty('--v', r.score); g.style.setProperty('--c', col(r.score)); g.append(el('span', r.score + '%')); box.append(g, el('h3', r.level));
  for (const [t, arr] of [['Suspicious indicators', r.suspicious || r.flags], ['Positive indicators', r.positive], ['Recommendations', r.recommendations]]) if (arr?.length) { box.append(el('b', t)); const ul = el('ul'); arr.forEach(x => ul.append(el('li', x))); box.append(ul); }
  if (r.smartReview) {
    const review = el('section', null, 'smart-review');
    const heading = el('div', null, 'smart-review-heading'); heading.append(el('span', 'LOCAL SMART ANALYSIS', 'smart-review-badge'), el('h3', r.smartReview.title));
    review.append(heading, el('p', `Company: ${r.smartReview.company}`, 'muted'));
    const completeness = el('div', null, 'completeness-meter');
    const meterLabel = el('div', null, 'completeness-label'); meterLabel.append(el('strong', 'Posting completeness'), el('span', `${r.smartReview.completeness.score}%`));
    const track = el('div', null, 'completeness-track'), fill = el('div', null, 'completeness-fill'); fill.style.width = `${r.smartReview.completeness.score}%`; track.append(fill); completeness.append(meterLabel, track); review.append(completeness);
    if (r.smartReview.extracted.skills.length) {
      review.append(el('h4', 'Skills and tools found'));
      const tags = el('div', null, 'skill-tags'); r.smartReview.extracted.skills.forEach(skill => tags.append(el('span', skill, 'skill-tag'))); review.append(tags);
    }
    if (r.smartReview.extracted.experienceMentions.length) review.append(el('p', `Experience phrases: ${r.smartReview.extracted.experienceMentions.join(', ')}`));
    if (r.smartReview.extracted.salaryMentions.length) review.append(el('p', `Compensation mentioned: ${r.smartReview.extracted.salaryMentions.join(', ')} (not benchmarked)`));
    if (r.smartReview.extracted.bulletResponsibilities.length) {
      review.append(el('h4', 'Responsibilities extracted')); const list = el('ul'); r.smartReview.extracted.bulletResponsibilities.forEach(value => list.append(el('li', value))); review.append(list);
    }
    if (r.smartReview.findings.length) {
      review.append(el('h4', 'Signals to clarify'));
      r.smartReview.findings.forEach(finding => { const item = el('article', null, 'ai-finding'); item.append(el('span', `${finding.severity} · ${finding.title}`, `ai-severity ${finding.severity}`), el('blockquote', `“${finding.evidence}”`), el('p', finding.explanation)); review.append(item); });
    }
    if (r.smartReview.completeness.missing.length) { review.append(el('h4', 'Details not found in the post')); const list = el('ul'); r.smartReview.completeness.missing.forEach(value => list.append(el('li', value))); review.append(list); }
    review.append(el('h4', 'Questions to ask the recruiter')); const questions = el('ul'); r.smartReview.questionsToAsk.forEach(value => questions.append(el('li', value))); review.append(questions);
    review.append(el('p', r.smartReview.notes.join(' '), 'muted')); box.append(review);
  }
  if (r.aiReview) {
    const ai = el('section', null, 'ai-review');
    ai.append(el('h3', 'AI job-post review'));
    if (r.aiReview.status === 'ready') {
      ai.append(el('p', r.aiReview.summary, 'ai-review-summary'));
      for (const [title, items] of [['Key requirements', r.aiReview.keyRequirements], ['Recruiter questions', r.aiReview.questionsToAsk], ['Important details not stated', r.aiReview.missingDetails]]) {
        if (!items?.length) continue;
        ai.append(el('h4', title)); const list = el('ul'); items.forEach(item => list.append(el('li', item))); ai.append(list);
      }
      if (r.aiReview.findings?.length) {
        ai.append(el('h4', 'Evidence-based observations'));
        for (const finding of r.aiReview.findings) {
          const item = el('article', null, 'ai-finding'); item.append(el('span', `${finding.severity} signal`, `ai-severity ${finding.severity}`));
          item.append(el('blockquote', `“${finding.evidence}”`), el('p', finding.explanation)); ai.append(item);
        }
      }
      ai.append(el('p', r.aiReview.note, 'muted'));
    } else {
      ai.append(el('p', r.aiReview.message, 'muted'));
      ai.append(el('p', 'The score and indicators above are rule-based, not generated by AI.', 'muted'));
    }
    box.append(ai);
  }
  if (r.source) { box.append(el('b', 'Posting source')); box.append(el('p', r.source.host ? `${r.source.source} · ${r.source.host}` : r.source.source)); if (r.source.note) box.append(el('p', r.source.note, 'muted')); }
  if (r.companyCheck) { box.append(el('b', 'Company check')); box.append(el('p', r.companyCheck.name ? `${r.companyCheck.name}: not independently verified` : 'No company name provided')); box.append(el('p', r.companyCheck.note, 'muted')); }
  if (r.officialLinkCheck) {
    const official = el('section', null, 'official-evidence'); official.append(el('h3', 'Company-site evidence'), el('p', r.officialLinkCheck.message));
    if (r.officialLinkCheck.evidence?.length) { const list = el('ul'); r.officialLinkCheck.evidence.forEach(value => list.append(el('li', value))); official.append(list); }
    if (r.officialLinkCheck.hiringLinks?.length) {
      official.append(el('h4', 'Job/careers links found on the supplied site'));
      const list = el('ul'); r.officialLinkCheck.hiringLinks.forEach(link => { const item = el('li'); const anchor = el('a', link.label); anchor.href = link.url; anchor.target = '_blank'; anchor.rel = 'noopener noreferrer'; item.append(anchor); list.append(item); }); official.append(list);
    }
    box.append(official);
  }
  if (r.linkCheck) { box.append(el('b', 'Link scan')); if (r.linkCheck.score != null) box.append(el('p', `URL risk score: ${r.linkCheck.score}%`)); if (r.linkCheck.finalSource) box.append(el('p', `Resolved destination: ${r.linkCheck.finalSource.source}${r.linkCheck.finalSource.host ? ` · ${r.linkCheck.finalSource.host}` : ''}`)); if (r.linkCheck.finalUrl && r.linkCheck.finalUrl !== r.linkCheck.url) box.append(el('p', `Final URL: ${r.linkCheck.finalUrl}`)); if (r.linkCheck.companyEvidence) box.append(el('p', r.linkCheck.companyEvidence.note, 'muted')); if (r.linkCheck.flags?.length) { const ul = el('ul'); r.linkCheck.flags.forEach(x => ul.append(el('li', x))); box.append(ul); } if (r.linkCheck.message) box.append(el('p', r.linkCheck.message, 'muted')); if (r.linkCheck.disclaimer) box.append(el('p', r.linkCheck.disclaimer, 'muted')); }
  const n = r.disclaimer || r.limitations; if (n) box.append(el('p', n, 'muted')); }
const run = (btn, out, fn) => { btn.onclick = async () => { btn.disabled = true; out.replaceChildren(el('p', 'Analysing…', 'muted')); try { show(out, await fn()); } catch (e) { out.replaceChildren(el('p', e.message, 'err')); } btn.disabled = false; }; };
run($('#j_go'), $('#j_out'), () => api('/analyze/job', 'POST', { role: $('#j_role').value, company: $('#j_co').value, description: $('#j_desc').value, salary: $('#j_sal').value, experience: $('#j_exp').value, url: $('#j_url').value, officialWebsite: $('#j_official_site').value, email: $('#j_em').value }));
run($('#c_go'), $('#c_out'), () => api('/verify/company', 'POST', { name: $('#c_n').value, website: $('#c_w').value, email: $('#c_e').value }));
run($('#u_go'), $('#u_out'), () => api('/scan/url', 'POST', { url: $('#u_in').value }));
const log = $('#log'); const add = (t, c) => { log.append(el('div', t, c)); log.scrollTop = 1e6; };
add('Hi! Ask me anything about fake job offers.', 'a');
$('#c_send').onclick = async () => { const m = $('#c_in').value.trim(); if (!m) return; $('#c_in').value = ''; add(m, 'u'); add('typing…', 'a'); const t = log.lastChild;
  try { t.textContent = (await api('/chat', 'POST', { message: m })).reply; } catch (e) { t.textContent = e.message; } };
$('#c_clr').onclick = () => log.replaceChildren();
function renderHistoryTable(table, history, limit = Infinity) {
  table.replaceChildren();
  const head = el('tr'); ['#', 'Job title', 'Company / source', 'Result', 'Date'].forEach(label => head.append(el('th', label)));
  const thead = el('thead'); thead.append(head); const tbody = el('tbody');
  if (!history.length) {
    const row = el('tr'), cell = el('td', 'No saved checks yet. Run a job or link check to see it here.'); cell.colSpan = 5; row.append(cell); tbody.append(row);
  } else {
    history.slice(0, limit).forEach((item, index) => {
      const input = item.input || {};
      const title = input.role || (item.type === 'company_verifications' ? 'Company check' : item.type === 'url_scans' ? 'Link scan' : 'Job post');
      const company = input.company || input.name || input.url || input.site || '—';
      const score = Number(item.score) || 0;
      const tone = score <= 30 ? 'low' : score <= 60 ? 'medium' : 'high';
      const result = el('span', `${score}% · ${item.level || (tone === 'low' ? 'Lower risk' : tone === 'medium' ? 'Review carefully' : 'Higher risk')}`, `history-status ${tone}`);
      const row = el('tr');
      [String(index + 1), title, company].forEach(value => row.append(el('td', value)));
      const resultCell = el('td'); resultCell.append(result); row.append(resultCell);
      row.append(el('td', item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'));
      tbody.append(row);
    });
  }
  table.append(thead, tbody);
}
async function loadDashboardOverview() {
  const table = $('#home-history');
  try {
    const history = await api('/history');
    const low = history.filter(item => Number(item.score) <= 30).length;
    const medium = history.filter(item => Number(item.score) > 30 && Number(item.score) <= 60).length;
    const high = history.filter(item => Number(item.score) > 60).length;
    $('#home-total').textContent = history.length;
    $('#home-low').textContent = low;
    $('#home-medium').textContent = medium;
    $('#home-high').textContent = high;
    renderHistoryTable(table, history, 5);
  } catch (error) {
    table.replaceChildren(); const row = el('tr'), cell = el('td', error.message); cell.colSpan = 5; row.append(cell); table.append(row);
  }
}
async function loadHist() {
  const table = $('#h_t'); table.replaceChildren();
  try { renderHistoryTable(table, await api('/history')); }
  catch (error) { const row = el('tr'), cell = el('td', error.message); cell.colSpan = 5; row.append(cell); table.append(row); }
}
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
