import { $, el, api, logout, requireSession } from './core.js';
await requireSession(); $('#out').onclick = logout;
function showAdminSection(sectionId) {
  document.querySelectorAll('.admin-section').forEach(section => section.classList.toggle('active', section.id === sectionId));
  document.querySelectorAll('.admin-nav button').forEach(button => button.classList.toggle('on', button.dataset.adminTarget === sectionId));
}
document.querySelectorAll('[data-admin-target]').forEach(button => button.addEventListener('click', () => showAdminSection(button.dataset.adminTarget)));
let st; try { st = await api('/admin/stats'); } catch { location.href = '/login.html'; }
for (const [k, v] of Object.entries(st)) { const d = el('div', null, 'glass stat'); d.append(el('b', v), el('span', k, 'muted')); $('#stats').append(d); }
const btn = (t, fn, c) => { const b = el('button', t, c); b.onclick = fn; return b; };
async function act(fn, q) { if (!confirm(q)) return; try { await fn(); } catch (e) { alert(e.message); } users(); logs(); }
async function users() { const t = $('#ut'); t.replaceChildren(); for (const u of await api('/admin/users?q=' + encodeURIComponent($('#q').value))) {
  const tr = el('tr'); [u.full_name || '-', u.email, u.status, new Date(u.created_at).toLocaleDateString()].forEach(x => tr.append(el('td', x))); const td = el('td');
  td.append(u.status === 'active' ? btn('Suspend', () => act(() => api(`/admin/users/${u.id}/status`, 'PATCH', { status: 'suspended' }), 'Suspend this user?'), 'danger') : btn('Restore', () => act(() => api(`/admin/users/${u.id}/status`, 'PATCH', { status: 'active' }), 'Restore this user?')),
    btn('Make admin', () => act(() => api(`/admin/users/${u.id}/role`, 'PATCH', { role: 'admin' }), 'Grant ADMIN role?'), 'ghost')); tr.append(td); t.append(tr); } }
async function reports() { const t = $('#rt'); t.replaceChildren(); for (const r of await api('/admin/reports')) { const tr = el('tr'); [r.target, r.description.slice(0, 120), r.status].forEach(x => tr.append(el('td', x))); const td = el('td');
  td.append(btn('Approve', async () => { await api('/admin/reports/' + r.id, 'PATCH', { status: 'approved' }); reports(); }), btn('Reject', async () => { await api('/admin/reports/' + r.id, 'PATCH', { status: 'rejected' }); reports(); }, 'ghost')); tr.append(td); t.append(tr); } }
async function logs() { const t = $('#lt'); t.replaceChildren(); for (const l of await api('/admin/logs')) { const tr = el('tr'); [new Date(l.created_at).toLocaleString(), l.action, l.target, JSON.stringify(l.meta)].forEach(x => tr.append(el('td', x))); t.append(tr); } }
$('#q').oninput = users; users(); reports(); logs();
