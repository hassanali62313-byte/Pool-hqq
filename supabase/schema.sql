-- Kinder Shield — Supabase PostgreSQL Schema (Production & GitHub Ready)
-- Powered by TechFinderHQ

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  phone text not null,
  email text not null,
  relationship text not null default 'Father',
  role text not null check (role in ('parent', 'guardian')) default 'parent',
  pin_hash text,
  two_factor_enabled boolean not null default true,
  plan text not null check (plan in ('free', 'plus')) default 'free',
  payment_method text check (payment_method in ('jazzcash', 'easypaisa', 'card')),
  retention_days integer not null check (retention_days in (7, 30, 90)) default 30,
  location_visibility text not null check (location_visibility in ('parent_only', 'parent_and_guardians')) default 'parent_and_guardians',
  notify_sos boolean not null default true,
  notify_zone boolean not null default true,
  notify_low_battery boolean not null default true,
  notify_daily_summary boolean not null default true,
  notify_fall_detection boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  phone text not null,
  relationship text not null,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.kids (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  age integer not null check (age >= 1 and age <= 18),
  gender text not null check (gender in ('Girl', 'Boy')),
  photo_url text,
  school text not null,
  class_name text not null,
  blood_group text not null,
  allergies text not null default 'None',
  pickup_persons text[] not null default '{}',
  chip_id text not null unique check (chip_id ~ '^KS-[0-9]{6}$'),
  device_type text not null check (device_type in ('watch', 'bracelet', 'pony_clip')),
  firmware_version text not null default 'v2.4.1',
  battery_pct integer not null default 100 check (battery_pct between 0 and 100),
  battery_health_pct integer not null default 98 check (battery_health_pct between 0 and 100),
  signal_bars integer not null default 4 check (signal_bars between 1 and 4),
  current_place text not null default 'Home',
  lat double precision not null,
  lng double precision not null,
  speed_kmh numeric(5,2) not null default 0,
  gps_accuracy_m integer not null default 5,
  status text not null default 'safe',
  last_sync_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.safe_zones (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  preset_type text not null default 'custom',
  address text not null,
  lat double precision not null,
  lng double precision not null,
  radius_m integer not null check (radius_m between 50 and 500),
  kid_ids uuid[] not null default '{}',
  alert_on_enter boolean not null default true,
  alert_on_leave boolean not null default true,
  school_hours_only boolean not null default false,
  school_hours_range text not null default '07:30 - 14:30',
  created_at timestamptz not null default now()
);

create table if not exists public.location_history (
  id bigint generated always as identity primary key,
  kid_id uuid not null references public.kids(id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  speed_kmh numeric(5,2) not null default 0,
  place_name text,
  recorded_at timestamptz not null default now()
);

create table if not exists public.sos_events (
  id uuid primary key default gen_random_uuid(),
  kid_id uuid not null references public.kids(id) on delete cascade,
  chip_id text not null,
  trigger_type text not null check (trigger_type in ('button_3s', 'fall_detection')),
  lat double precision not null,
  lng double precision not null,
  place_name text not null,
  battery_pct integer not null,
  status text not null check (status in ('active', 'resolved', 'false_alarm')) default 'active',
  escalation_log jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  kid_id uuid references public.kids(id) on delete cascade,
  type text not null check (type in ('sos', 'zone', 'battery', 'system')),
  title text not null,
  message text not null,
  location_name text not null,
  lat double precision not null,
  lng double precision not null,
  status text not null check (status in ('active', 'resolved')) default 'active',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (COPPA & Child Privacy Compliance)
alter table public.profiles enable row level security;
alter table public.emergency_contacts enable row level security;
alter table public.kids enable row level security;
alter table public.safe_zones enable row level security;
alter table public.location_history enable row level security;
alter table public.sos_events enable row level security;
alter table public.alerts enable row level security;

create policy "Parents manage own profile" on public.profiles
  for all using (auth.uid() = id);

create policy "Parents manage own contacts" on public.emergency_contacts
  for all using (auth.uid() = parent_id);

create policy "Parents manage own kids" on public.kids
  for all using (auth.uid() = parent_id);

create policy "Parents manage own safe zones" on public.safe_zones
  for all using (auth.uid() = parent_id);

create policy "Parents view own kids location history" on public.location_history
  for select using (
    exists (select 1 from public.kids k where k.id = location_history.kid_id and k.parent_id = auth.uid())
  );

create policy "Parents manage own kids sos" on public.sos_events
  for all using (
    exists (select 1 from public.kids k where k.id = sos_events.kid_id and k.parent_id = auth.uid())
  );

create policy "Parents manage own alerts" on public.alerts
  for all using (auth.uid() = parent_id);
