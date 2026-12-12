import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
const cfg = await (await fetch('/api/config')).json();
export const sb = createClient(cfg.url, cfg.anonKey); // anon key only; sessions managed by Supabase
export const $ = (s, r = document) => r.querySelector(s);
export function el(tag, text, cls) { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; } // textContent => XSS-safe
export async function api(path, method = 'GET', body) {
  const { data } = await sb.auth.getSession(); const t = data.session?.access_token;
  const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (r.status === 401 || (r.status === 403 && /not active/.test(j.error || ''))) { await sb.auth.signOut(); location.href = '/index.html'; }
  if (!r.ok) throw new Error(j.error || 'Request failed'); return j;
}
export async function requireSession() { const { data } = await sb.auth.getSession(); if (!data.session) { location.href = '/index.html'; throw 0; } return data.session; }
export const logout = async () => { await sb.auth.signOut(); location.href = '/index.html'; };
