-- Vision2Victory: adds the Ironman program. Run once in Supabase: SQL Editor → New query → paste → Run.
-- Safe to run more than once. Run it BEFORE the new version of the app goes live, or saving Settings will fail.

alter table public.profiles add column if not exists program text not null default 'netball';
alter table public.profiles add column if not exists race_date date not null default '2027-12-05';
alter table public.profiles drop constraint if exists profiles_program_check;
alter table public.profiles add constraint profiles_program_check check (program in ('netball','ironman'));

-- Swims, rides, runs and races. Private to each user like every other table.
create table if not exists public.endurance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  date date not null,
  week int,
  plan_key text,
  sport text not null check (sport in ('swim','bike','run','race','other')),
  title text not null,
  minutes numeric,
  distance_km numeric,
  avg_hr numeric,
  avg_power numeric,
  rpe numeric,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists endurance_user_date on public.endurance (user_id, date desc);

alter table public.endurance enable row level security;
drop policy if exists "own rows" on public.endurance;
create policy "own rows" on public.endurance for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.endurance to authenticated;
