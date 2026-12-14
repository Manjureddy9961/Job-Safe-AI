create extension if not exists pgcrypto;
create table if not exists profiles(id uuid primary key references auth.users(id) on delete cascade, full_name text, email text,
  status text not null default 'active' check (status in ('active','suspended','inactive')), created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists user_roles(user_id uuid primary key references auth.users(id) on delete cascade, role text not null default 'user' check (role in ('user','admin')));
do $$ declare t text; begin
  foreach t in array array['job_analyses','company_verifications','url_scans','upload_scans'] loop
    execute format('create table if not exists %I(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
      input jsonb, score int check (score between 0 and 100), level text, result jsonb, created_at timestamptz default now())', t);
    execute format('create index if not exists %I on %I(user_id, created_at desc)', t||'_idx', t);
  end loop; end $$;
create table if not exists community_reports(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  target text not null, description text not null, status text not null default 'pending' check (status in ('pending','approved','rejected')), created_at timestamptz default now());
create table if not exists community_report_dismissals(user_id uuid not null references auth.users(id) on delete cascade,
  report_id uuid not null references community_reports(id) on delete cascade, created_at timestamptz default now(), primary key(user_id, report_id));
create table if not exists chat_history(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')), content text not null, created_at timestamptz default now());
create table if not exists admin_logs(id uuid primary key default gen_random_uuid(), admin_id uuid references auth.users(id) on delete set null,
  action text not null, target text, meta jsonb, created_at timestamptz default now());
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into profiles(id,full_name,email) values (new.id, new.raw_user_meta_data->>'full_name', new.email);
  insert into user_roles(user_id,role) values (new.id,'user'); return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
