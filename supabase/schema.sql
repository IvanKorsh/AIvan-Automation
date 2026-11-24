-- ============================================================
-- AIvan Automations — Supabase PostgreSQL + Storage Schema
-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor)
-- ============================================================

-- 1. Case Studies Table
create table if not exists public.case_studies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  short_summary text not null,
  problem text not null,
  architecture text not null,
  tech_stack text[] not null default '{}',
  key_metric text not null,
  results_breakdown text not null,
  images text[] not null default '{}',
  display_order integer not null default 0,
  workflow_graph jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migration for existing databases
alter table public.case_studies
  add column if not exists workflow_graph jsonb;

-- Keep updated_at current on every update
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_case_studies_updated_at on public.case_studies;
create trigger set_case_studies_updated_at
  before update on public.case_studies
  for each row
  execute function public.handle_updated_at();

-- Index for fast carousel ordering
create index if not exists idx_case_studies_display_order
  on public.case_studies (display_order asc, created_at desc);

-- 2. Admin Guard Helper (Hardened RLS)
-- IMPORTANT:
-- 1) In Supabase Dashboard -> Authentication -> Providers -> Email,
--    DISABLE "Allow new users to sign up" so strangers cannot create accounts.
-- 2) Replace 'admin@aivan.ai' below with your real Supabase admin email
--    (or assign {"role": "admin"} in raw_app_meta_data for your admin user).
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select
    auth.role() = 'authenticated'
    and (
      coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
      or lower(coalesce(auth.jwt() ->> 'email', '')) in (
        'admin@aivan.ai'
      )
    );
$$;

-- 3. Row Level Security (RLS)
alter table public.case_studies enable row level security;

-- Public visitors can read all case studies
drop policy if exists "Public can read case studies" on public.case_studies;
create policy "Public can read case studies"
  on public.case_studies
  for select
  using (true);

-- Only verified admins can insert, update, or delete
drop policy if exists "Authenticated admins can insert case studies" on public.case_studies;
create policy "Authenticated admins can insert case studies"
  on public.case_studies
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Authenticated admins can update case studies" on public.case_studies;
create policy "Authenticated admins can update case studies"
  on public.case_studies
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Authenticated admins can delete case studies" on public.case_studies;
create policy "Authenticated admins can delete case studies"
  on public.case_studies
  for delete
  to authenticated
  using (public.is_admin());

-- 4. Storage Bucket for Case Study Images (`case-images`)
-- Restricts MIME types to safe raster formats (blocks SVG XSS) and 5 MB max size
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'case-images',
  'case-images',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

-- Public read access for uploaded case images
drop policy if exists "Public can view case images" on storage.objects;
create policy "Public can view case images"
  on storage.objects
  for select
  using (bucket_id = 'case-images');

-- Only verified admins can upload, update, and delete images in `case-images`
drop policy if exists "Authenticated admins can upload case images" on storage.objects;
create policy "Authenticated admins can upload case images"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'case-images' and public.is_admin());

drop policy if exists "Authenticated admins can update case images" on storage.objects;
create policy "Authenticated admins can update case images"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'case-images' and public.is_admin());

drop policy if exists "Authenticated admins can delete case images" on storage.objects;
create policy "Authenticated admins can delete case images"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'case-images' and public.is_admin());

-- 5. Optional Leads Table (used automatically by /api/lead.ts if created)
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null default '',
  company_url text not null,
  bottleneck text not null default '',
  notes text not null default '',
  source_page text not null default '/',
  source text not null default 'NoSleep Ops Portfolio',
  submitted_at timestamptz not null default now()
);

alter table public.leads enable row level security;

drop policy if exists "Public can submit leads" on public.leads;
create policy "Public can submit leads"
  on public.leads
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Only admins can read leads" on public.leads;
create policy "Only admins can read leads"
  on public.leads
  for select
  to authenticated
  using (public.is_admin());
