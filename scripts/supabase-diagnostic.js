const { createClient } = require('@supabase/supabase-js');

async function main() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Configure them in .env before running this diagnostic.');
    process.exitCode = 1;
    return;
  }

  try {
    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { error } = await db.from('profiles').select('email,status').limit(1);
    if (error) throw error;
    console.log('Supabase connection and profiles query succeeded.');
  } catch (error) {
    console.error(`Supabase diagnostic failed: ${error.message}`);
    process.exitCode = 1;
  }
}

main();