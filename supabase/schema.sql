-- ==============================================================================
-- ATS Resume Analyzer — Supabase Database Schema, Indexes, RLS & Storage Policies
-- Run this script in your Supabase project SQL Editor.
-- ==============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. profiles
-- ------------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Automatically create a profile row when a new Supabase Auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do update
  set email = excluded.email,
      full_name = case
        when coalesce(public.profiles.full_name, '') = '' then excluded.full_name
        else public.profiles.full_name
      end,
      updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 2. resumes
-- ------------------------------------------------------------------------------
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  file_path text not null,
  extracted_text text not null,
  file_type text not null check (file_type in ('pdf', 'docx')),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 10485760),
  page_count integer,
  word_count integer not null default 0,
  parsed_metrics jsonb not null default '{}'::jsonb,
  uploaded_at timestamptz not null default now()
);

create index if not exists idx_resumes_user_id on public.resumes(user_id);
create index if not exists idx_resumes_uploaded_at on public.resumes(uploaded_at desc);

-- ------------------------------------------------------------------------------
-- 3. job_descriptions
-- ------------------------------------------------------------------------------
create table if not exists public.job_descriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_title text not null,
  company_name text,
  description text not null,
  required_skills text,
  preferred_skills text,
  responsibilities text,
  qualifications text,
  created_at timestamptz not null default now()
);

create index if not exists idx_job_descriptions_user_id on public.job_descriptions(user_id);
create index if not exists idx_job_descriptions_created_at on public.job_descriptions(created_at desc);

-- ------------------------------------------------------------------------------
-- 4. resume_analyses
-- ------------------------------------------------------------------------------
create table if not exists public.resume_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resume_id uuid not null references public.resumes(id) on delete cascade,
  job_description_id uuid references public.job_descriptions(id) on delete set null,
  evaluation_type text not null check (evaluation_type in ('general', 'job_specific')),
  general_score numeric(5,2) not null check (general_score >= 0 and general_score <= 100),
  job_match_score numeric(5,2) check (job_match_score is null or (job_match_score >= 0 and job_match_score <= 100)),
  category_scores jsonb not null default '{}'::jsonb,
  strengths jsonb not null default '[]'::jsonb,
  weaknesses jsonb not null default '[]'::jsonb,
  keyword_analysis jsonb not null default '{}'::jsonb,
  suggestions jsonb not null default '[]'::jsonb,
  ai_mode text not null default 'deterministic',
  created_at timestamptz not null default now()
);

create index if not exists idx_resume_analyses_user_id on public.resume_analyses(user_id);
create index if not exists idx_resume_analyses_resume_id on public.resume_analyses(resume_id);
create index if not exists idx_resume_analyses_created_at on public.resume_analyses(created_at desc);

-- ------------------------------------------------------------------------------
-- 5. reports
-- ------------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  analysis_id uuid not null references public.resume_analyses(id) on delete cascade,
  report_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_user_id on public.reports(user_id);
create index if not exists idx_reports_analysis_id on public.reports(analysis_id);

-- ------------------------------------------------------------------------------
-- 6. contact_messages (optional — public submission, server-read only)
-- ------------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ------------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.resumes enable row level security;
alter table public.job_descriptions enable row level security;
alter table public.resume_analyses enable row level security;
alter table public.reports enable row level security;
alter table public.contact_messages enable row level security;

-- profiles policies
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- resumes policies
create policy "Users can view own resumes"
  on public.resumes for select
  using (auth.uid() = user_id);

create policy "Users can insert own resumes"
  on public.resumes for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own resumes"
  on public.resumes for delete
  using (auth.uid() = user_id);

-- job_descriptions policies
create policy "Users can view own job descriptions"
  on public.job_descriptions for select
  using (auth.uid() = user_id);

create policy "Users can insert own job descriptions"
  on public.job_descriptions for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own job descriptions"
  on public.job_descriptions for delete
  using (auth.uid() = user_id);

-- resume_analyses policies
create policy "Users can view own analyses"
  on public.resume_analyses for select
  using (auth.uid() = user_id);

create policy "Users can insert own analyses"
  on public.resume_analyses for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own analyses"
  on public.resume_analyses for delete
  using (auth.uid() = user_id);

-- reports policies
create policy "Users can view own reports"
  on public.reports for select
  using (auth.uid() = user_id);

create policy "Users can insert own reports"
  on public.reports for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own reports"
  on public.reports for delete
  using (auth.uid() = user_id);

-- contact_messages: insert allowed for anon/authenticated, no public SELECT
create policy "Anyone can submit contact message"
  on public.contact_messages for insert
  with check (true);

-- ------------------------------------------------------------------------------
-- Private Storage Buckets & Per-User Folder Policies
-- Files must be stored at: <user_id>/<filename>
-- ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  10485760,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'reports',
  'reports',
  false,
  20971520,
  array['application/pdf']
)
on conflict (id) do nothing;

-- Storage RLS for resumes bucket
create policy "Users can upload own resumes"
  on storage.objects for insert
  with check (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can view own resumes"
  on storage.objects for select
  using (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can delete own resumes"
  on storage.objects for delete
  using (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Storage RLS for reports bucket
create policy "Users can upload own reports"
  on storage.objects for insert
  with check (
    bucket_id = 'reports'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can view own reports"
  on storage.objects for select
  using (
    bucket_id = 'reports'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can delete own reports"
  on storage.objects for delete
  using (
    bucket_id = 'reports'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
