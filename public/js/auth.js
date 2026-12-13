import { sb, $, api } from './core.js';
const requestedMode = new URLSearchParams(location.search).get('mode');
const allowedModes = new Set(['job', 'company', 'url', 'upload', 'analysis', 'chat', 'history', 'community', 'about']);
const dashboardUrl = allowedModes.has(requestedMode) ? `/dashboard.html?mode=${encodeURIComponent(requestedMode)}` : '/dashboard.html';
let mode = 'login'; const msg = (t, ok) => { const m = $('#msg'); m.textContent = t; m.className = 'msg ' + (ok ? 'ok' : 'err'); };
{ const { data } = await sb.auth.getSession(); if (data.session) { try { await api('/me'); location.href = dashboardUrl; } catch {} } }
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { mode = b.dataset.m;
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b)); $('#name').hidden = mode !== 'register'; $('#pwrow').hidden = mode === 'forgot';
  $('#sbar').hidden = mode !== 'register'; $('#go').textContent = { login: 'Login', register: 'Create account', forgot: 'Send reset link' }[mode]; msg(''); });
$('#show').onchange = e => $('#pw').type = e.target.checked ? 'text' : 'password';
$('#pw').oninput = e => { const v = e.target.value; const sc = [/.{8,}/, /[A-Z]/, /[a-z]/, /\d/, /[^\w\s]/].filter(r => r.test(v)).length; const i = $('#sbar i'); i.style.width = sc * 20 + '%'; i.style.background = sc < 3 ? '#ff5c7a' : sc < 5 ? '#ffc247' : '#2ecc8f'; };
$('#go').onclick = async () => {
  const email = $('#email').value.trim(), pw = $('#pw').value; if (!/^\S+@\S+\.\S+$/.test(email)) return msg('Enter a valid email');
  $('#go').disabled = true;
  try {
    if (mode === 'forgot') { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin }); if (error) throw error; msg('Reset link sent if the account exists.', 1); }
    else if (mode === 'register') { if (pw.length < 8) throw new Error('Password must be at least 8 characters');
      const { data, error } = await sb.auth.signUp({ email, password: pw, options: { data: { full_name: $('#name').value.trim().slice(0, 100) } } }); if (error) throw error;
      if (data.session) location.href = dashboardUrl; else msg('Registered! Check your email to confirm, then login.', 1); }
    else { const { error } = await sb.auth.signInWithPassword({ email, password: pw }); if (error) throw error; await api('/me'); location.href = dashboardUrl; }
  } catch (e) { msg(e.message); } $('#go').disabled = false; };
// Hidden admin: 3s long-press ONLY opens the modal; access is decided by the backend.
const logo = $('#logo'); let timer; const start = e => { e.preventDefault(); timer = setTimeout(() => { logo.classList.add('glow'); setTimeout(() => logo.classList.remove('glow'), 900); $('#admin').classList.add('show'); }, 3000); }; const cancel = () => clearTimeout(timer);
logo.addEventListener('mousedown', start); logo.addEventListener('touchstart', start, { passive: false }); ['mouseup', 'mouseleave', 'touchend', 'touchcancel'].forEach(ev => logo.addEventListener(ev, cancel));
$('#aclose').onclick = () => $('#admin').classList.remove('show');
$('#ago').onclick = async () => { const a = $('#amsg'); a.textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('#aem').value.trim(), password: $('#apw').value }); if (error) return a.textContent = 'Invalid credentials';
  try { const me = await api('/me'); if (me.role !== 'admin') throw 0; location.href = '/admin-dashboard.html'; } catch { await sb.auth.signOut(); a.textContent = 'Not authorised as administrator'; } };
