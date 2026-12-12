alter table profiles enable row level security; alter table user_roles enable row level security;
alter table community_reports enable row level security; alter table chat_history enable row level security; alter table admin_logs enable row level security;
-- users may only update full_name (cannot touch status/role)
revoke update on profiles from authenticated, anon; grant update(full_name) on profiles to authenticated;
create policy "own profile read" on profiles for select using (auth.uid()=id);
create policy "own profile update" on profiles for update using (auth.uid()=id) with check (auth.uid()=id);
create policy "own role read" on user_roles for select using (auth.uid()=user_id);  -- no write policies: only service role can change roles
do $$ declare t text; begin
  foreach t in array array['job_analyses','company_verifications','url_scans','upload_scans'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "own select" on %I for select using (auth.uid()=user_id)', t);
    execute format('create policy "own insert" on %I for insert with check (auth.uid()=user_id)', t);
    execute format('create policy "own delete" on %I for delete using (auth.uid()=user_id)', t);
  end loop; end $$;
create policy "reports read approved or own" on community_reports for select using (status='approved' or auth.uid()=user_id);
create policy "reports insert own pending" on community_reports for insert with check (auth.uid()=user_id and status='pending');
create policy "chat own select" on chat_history for select using (auth.uid()=user_id);
create policy "chat own insert" on chat_history for insert with check (auth.uid()=user_id);
-- admin_logs: RLS on, no policies => accessible only via backend service role
