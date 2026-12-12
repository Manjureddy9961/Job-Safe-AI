const db = require('../config/supabase');
async function requireAuth(req, res, next) {
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    if (!token) return res.status(401).json({ error: 'Not authenticated' });
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) { console.error('GETUSER ERROR:', error && error.message); return res.status(401).json({ error: 'Invalid or expired session' }); }
    const { data: p, error: pe } = await db.from('profiles').select('status,full_name').eq('id', data.user.id).maybeSingle();
    const { data: r, error: re } = await db.from('user_roles').select('role').eq('user_id', data.user.id).maybeSingle();
    if (pe || re) { console.error('DB ERROR:', pe && pe.message, re && re.message); return res.status(500).json({ error: 'Profile query error: ' + ((pe || re).message) }); }
    if (!p || p.status !== 'active') return res.status(403).json({ error: 'Account is not active' });
    req.user = { id: data.user.id, email: data.user.email, name: p.full_name, role: r?.role || 'user' };
    next();
  } catch (e) { console.error('AUTH CRASH:', e); res.status(500).json({ error: 'Auth failure: ' + e.message }); }
}
const requireAdmin = (req, res, next) =>
  req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admin only' });
module.exports = { requireAuth, requireAdmin };