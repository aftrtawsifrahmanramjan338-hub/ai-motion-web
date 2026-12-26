-- Run this SQL in Supabase Dashboard > SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  project_type text not null default 'motion',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  original_filename text not null,
  storage_provider text not null check (storage_provider in ('supabase','cloudinary')),
  storage_path text,
  storage_url text,
  cloudinary_public_id text,
  resource_type text,
  mime_type text,
  file_size bigint not null default 0,
  upload_status text not null default 'uploaded',
  created_at timestamptz not null default now()
);

create table if not exists public.features (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  icon text,
  route text,
  is_published boolean not null default false,
  is_enabled boolean not null default true,
  is_new boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.storage_events (
  id uuid primary key default gen_random_uuid(),
  upload_id uuid references public.uploads(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  from_provider text,
  to_provider text,
  event_type text not null,
  reason text,
  status text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.uploads enable row level security;
alter table public.features enable row level security;
alter table public.storage_events enable row level security;

create policy "Users can read own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users manage own projects" on public.projects for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own uploads" on public.uploads for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users read published features" on public.features for select using (is_published = true and is_enabled = true);
create policy "Users read own storage events" on public.storage_events for select using (auth.uid() = user_id);

-- Create the private media bucket in Storage UI with name: user-media
-- Storage policies:
-- SELECT/INSERT/DELETE only when the first folder segment equals auth.uid()::text.
-- Do not make this bucket public.
-- Admin role must be assigned securely by a trusted server/database operator, never by a user-facing form.
