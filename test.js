const { createClient } = require('@supabase/supabase-js');
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
db.from('profiles').select('email,status').then(r => console.log(JSON.stringify(r, null, 2)));


