-- Schema idempotente do Gym Tracker para Supabase (PostgreSQL + RLS)
-- Execute este script no SQL Editor do seu projeto Supabase.

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  exercise text not null check (char_length(trim(exercise)) between 2 and 60),
  weight numeric(6,1) not null check (weight >= 0 and weight <= 1000),
  sets smallint not null default 1 check (sets between 1 and 50),
  reps smallint not null check (reps between 1 and 200),
  set_method text not null default 'normal',
  workout_date date not null,
  notes text not null default '' check (char_length(notes) <= 200),
  created_at timestamptz not null default now()
);

alter table public.workouts add column if not exists set_method text not null default 'normal';
alter table public.workouts drop constraint if exists workouts_weight_check;
alter table public.workouts add constraint workouts_weight_check check (weight >= 0 and weight <= 1000);

create index if not exists workouts_user_date_idx
  on public.workouts (user_id, workout_date desc, created_at desc);

alter table public.workouts enable row level security;
alter table public.workouts force row level security;

drop policy if exists workouts_select_own on public.workouts;
create policy workouts_select_own on public.workouts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists workouts_insert_own on public.workouts;
create policy workouts_insert_own on public.workouts
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists workouts_update_own on public.workouts;
create policy workouts_update_own on public.workouts
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists workouts_delete_own on public.workouts;
create policy workouts_delete_own on public.workouts
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Rotina semanal por usuário (1 documento JSONB por user_id)
create table if not exists public.user_routines (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  routine_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_routines enable row level security;
alter table public.user_routines force row level security;

drop policy if exists user_routines_select_own on public.user_routines;
create policy user_routines_select_own on public.user_routines
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists user_routines_insert_own on public.user_routines;
create policy user_routines_insert_own on public.user_routines
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists user_routines_update_own on public.user_routines;
create policy user_routines_update_own on public.user_routines
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists user_routines_delete_own on public.user_routines;
create policy user_routines_delete_own on public.user_routines
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
