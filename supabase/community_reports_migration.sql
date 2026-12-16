-- Run once in the Supabase SQL editor to enable shared community notifications
-- and account-specific dismissals for an existing JobShield AI database.
create table if not exists community_report_dismissals (
  user_id uuid not null references auth.users(id) on delete cascade,
  report_id uuid not null references community_reports(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, report_id)
);

alter table community_reports enable row level security;
alter table community_report_dismissals enable row level security;

drop policy if exists "reports read approved or own" on community_reports;
drop policy if exists "reports read visible community reports" on community_reports;
create policy "reports read visible community reports"
  on community_reports for select to authenticated using (status <> 'rejected');

drop policy if exists "own community report dismissals" on community_report_dismissals;
create policy "own community report dismissals"
  on community_report_dismissals for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
