-- Trove V1 Initial Database Schema & Row Level Security
-- Target market: US | Currency: USD

create extension if not exists "pgcrypto";

-- 1. User Profiles
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  subscription_status text not null default 'trial'
    check (subscription_status in ('trial', 'active', 'canceled', 'expired')),
  trial_ends_at timestamptz,
  renewal_date timestamptz,
  prebilling_reminder_sent_at timestamptz,
  apns_device_token text,
  goal_title text not null default 'Japan Trip',
  goal_target_usd numeric(10, 2) not null default 2000.00 check (goal_target_usd > 0),
  avg_order_usd numeric(10, 2) not null default 38.00 check (avg_order_usd > 0),
  total_saved_usd numeric(10, 2) not null default 0.00 check (total_saved_usd >= 0),
  current_streak int not null default 0 check (current_streak >= 0),
  longest_streak int not null default 0 check (longest_streak >= 0),
  streak_freezes_available int not null default 1 check (streak_freezes_available >= 0),
  utm_source text,
  creator_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Block Windows
create table if not exists public.block_windows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  name text not null default 'Late-Night Protection',
  start_time time not null default '19:30:00',
  end_time time not null default '00:30:00',
  weekdays int[] not null default array[0, 1, 2, 3, 4, 5, 6],
  is_enabled boolean not null default true,
  cooldown_minutes int not null default 60 check (cooldown_minutes in (15, 60, 360, 1440)),
  web_domains text[] not null default array[
    'doordash.com',
    'ubereats.com',
    'grubhub.com',
    'postmates.com',
    'amazon.com',
    'shein.com',
    'temu.com'
  ],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Evening Sessions
create table if not exists public.evening_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  window_id uuid references public.block_windows(id) on delete set null,
  session_date date not null,
  status text not null default 'active'
    check (status in ('active', 'won', 'overridden', 'frozen')),
  shield_hits int not null default 0 check (shield_hits >= 0),
  override_count int not null default 0 check (override_count >= 0),
  saved_amount_usd numeric(10, 2) not null default 0.00 check (saved_amount_usd >= 0),
  last_hit_hour int check (last_hit_hour is null or (last_hit_hour >= 0 and last_hit_hour <= 23)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, session_date)
);

-- 4. Analytics Events
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.user_profiles(id) on delete set null,
  event_name text not null,
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 5. One-Time Deep Link & Portal Auth Tokens
create table if not exists public.one_time_auth_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  token_hash text not null unique,
  purpose text not null check (purpose in ('ios_deeplink', 'portal_magic_link')),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_user_profiles_stripe_customer on public.user_profiles(stripe_customer_id);
create index if not exists idx_user_profiles_trial_reminder on public.user_profiles(subscription_status, trial_ends_at)
  where prebilling_reminder_sent_at is null;
create index if not exists idx_block_windows_user on public.block_windows(user_id);
create index if not exists idx_evening_sessions_user_date on public.evening_sessions(user_id, session_date desc);
create index if not exists idx_analytics_events_user_name on public.analytics_events(user_id, event_name, created_at desc);
create index if not exists idx_one_time_auth_tokens_hash on public.one_time_auth_tokens(token_hash);

-- Updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_profiles_updated on public.user_profiles;
create trigger trg_user_profiles_updated
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_block_windows_updated on public.block_windows;
create trigger trg_block_windows_updated
  before update on public.block_windows
  for each row execute function public.set_updated_at();

drop trigger if exists trg_evening_sessions_updated on public.evening_sessions;
create trigger trg_evening_sessions_updated
  before update on public.evening_sessions
  for each row execute function public.set_updated_at();

-- Enable Row Level Security
alter table public.user_profiles enable row level security;
alter table public.block_windows enable row level security;
alter table public.evening_sessions enable row level security;
alter table public.analytics_events enable row level security;
alter table public.one_time_auth_tokens enable row level security;

-- RLS Policies: user_profiles
drop policy if exists "Users can view own profile" on public.user_profiles;
create policy "Users can view own profile"
  on public.user_profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update own profile settings" on public.user_profiles;
create policy "Users can update own profile settings"
  on public.user_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can delete own profile" on public.user_profiles;
create policy "Users can delete own profile"
  on public.user_profiles for delete
  using (auth.uid() = id);

-- RLS Policies: block_windows
drop policy if exists "Users manage own block windows" on public.block_windows;
create policy "Users manage own block windows"
  on public.block_windows for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS Policies: evening_sessions
drop policy if exists "Users manage own evening sessions" on public.evening_sessions;
create policy "Users manage own evening sessions"
  on public.evening_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS Policies: analytics_events
drop policy if exists "Users can read own analytics events" on public.analytics_events;
create policy "Users can read own analytics events"
  on public.analytics_events for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own analytics events" on public.analytics_events;
create policy "Users can insert own analytics events"
  on public.analytics_events for insert
  with check (auth.uid() = user_id or user_id is null);

-- RLS Policies: one_time_auth_tokens (service_role only; no direct client access)
drop policy if exists "No direct client access to one_time_auth_tokens" on public.one_time_auth_tokens;
create policy "No direct client access to one_time_auth_tokens"
  on public.one_time_auth_tokens for all
  using (false);
