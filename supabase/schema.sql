-- Vision2Victory database. Run once in Supabase: SQL Editor → New query → paste → Run.
-- Every table is private to the signed-in user (row-level security).

create table if not exists public.profiles (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  name text not null default 'Oli',
  program_start date not null default '2026-10-26',
  day_map jsonb not null default '{}'::jsonb,
  bar_kg numeric not null default 20,
  trap_bar_kg numeric not null default 25,
  preseason boolean not null default false,
  program text not null default 'netball' check (program in ('netball','ironman')),
  race_date date not null default '2027-12-05',
  updated_at timestamptz not null default now()
);

create table if not exists public.maxes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  lift text not null check (lift in ('squat','bench','deadlift','ohp','clean')),
  kg numeric not null check (kg > 0),
  tested_on date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  date date not null,
  week int,
  session_key text,
  title text not null,
  phase text,
  feeling text,
  notes text,
  status text not null default 'done' check (status in ('in_progress','done')),
  source text not null default 'app' check (source in ('app','import')),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists public.sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  session_id uuid not null references public.sessions on delete cascade,
  exercise text not null,
  ord int not null default 0,
  set_no int not null default 1,
  target text,
  reps numeric,
  kg numeric,
  done boolean not null default true,
  note text,
  volume_override numeric,
  pr boolean not null default false
);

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
create index if not exists sessions_user_date on public.sessions (user_id, date desc);
create index if not exists sets_session on public.sets (session_id);
create index if not exists sets_user_ex on public.sets (user_id, exercise);
create index if not exists maxes_user on public.maxes (user_id, tested_on desc);

alter table public.profiles enable row level security;
alter table public.maxes enable row level security;
alter table public.sessions enable row level security;
alter table public.sets enable row level security;
alter table public.endurance enable row level security;

do $$
declare t text;
begin
  foreach t in array array['profiles','maxes','sessions','sets','endurance'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Newer Supabase projects don't give signed-in users access to new tables automatically.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.maxes, public.sessions, public.sets, public.endurance to authenticated;
