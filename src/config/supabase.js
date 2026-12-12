const { createClient } = require('@supabase/supabase-js');
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
// Service-role client: server only, bypasses RLS. Authorization is enforced in middleware.
module.exports = createClient(SUPABASE_URL || 'http://missing', SUPABASE_SERVICE_ROLE_KEY || 'missing', { auth: { persistSession: false } });
