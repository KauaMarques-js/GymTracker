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

-- =====================================================================
-- Fluxo Aluno & Personal Trainer (Perfis, Vínculos, Fichas e Modelos)
-- =====================================================================

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  role text not null default 'student' check (role in ('student', 'trainer')),
  display_name text not null default '' check (char_length(display_name) <= 80),
  invite_code text unique check (invite_code is null or char_length(invite_code) between 6 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx
  on public.profiles (role);

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

create table if not exists public.trainer_students (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trainer_students_not_self check (trainer_id <> student_id),
  constraint trainer_students_unique_pair unique (trainer_id, student_id)
);

create index if not exists trainer_students_trainer_status_idx
  on public.trainer_students (trainer_id, status);

create index if not exists trainer_students_student_status_idx
  on public.trainer_students (student_id, status);

alter table public.trainer_students enable row level security;
alter table public.trainer_students force row level security;

-- Políticas de profiles
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists profiles_select_linked on public.profiles;
create policy profiles_select_linked on public.profiles
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.trainer_students ts
      where ts.status in ('pending', 'active')
        and (
          (ts.trainer_id = (select auth.uid()) and ts.student_id = public.profiles.user_id)
          or
          (ts.student_id = (select auth.uid()) and ts.trainer_id = public.profiles.user_id)
        )
    )
  );

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Políticas de trainer_students
drop policy if exists trainer_students_select_participant on public.trainer_students;
create policy trainer_students_select_participant on public.trainer_students
  for select
  to authenticated
  using ((select auth.uid()) in (trainer_id, student_id));

drop policy if exists trainer_students_update_trainer on public.trainer_students;
create policy trainer_students_update_trainer on public.trainer_students
  for update
  to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id);

drop policy if exists trainer_students_update_student on public.trainer_students;
create policy trainer_students_update_student on public.trainer_students
  for update
  to authenticated
  using ((select auth.uid()) = student_id)
  with check ((select auth.uid()) = student_id and status = 'revoked');

-- RPC segura para aluno solicitar vínculo via código do personal
create or replace function public.request_trainer_link(p_invite_code text)
returns table (
  link_id uuid,
  trainer_id uuid,
  trainer_name text,
  status text
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_student_id uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_invite_code, '')));
  v_trainer_id uuid;
  v_trainer_name text;
  v_link_id uuid;
  v_status text;
begin
  if v_student_id is null then
    raise exception 'Usuário não autenticado.';
  end if;

  if v_code = '' then
    raise exception 'Informe o código do Personal.';
  end if;

  select p.user_id, coalesce(nullif(trim(p.display_name), ''), 'Personal Trainer')
    into v_trainer_id, v_trainer_name
  from public.profiles p
  where p.role = 'trainer'
    and upper(p.invite_code) = v_code
  limit 1;

  if v_trainer_id is null then
    raise exception 'Código de Personal não encontrado.';
  end if;

  if v_trainer_id = v_student_id then
    raise exception 'Você não pode se vincular ao seu próprio código.';
  end if;

  insert into public.trainer_students (trainer_id, student_id, status)
  values (v_trainer_id, v_student_id, 'pending')
  on conflict on constraint trainer_students_unique_pair do update
    set status = case
      when public.trainer_students.status = 'active' then 'active'
      else 'pending'
    end,
    updated_at = now()
  returning public.trainer_students.id, public.trainer_students.status
    into v_link_id, v_status;

  return query select v_link_id, v_trainer_id, v_trainer_name, v_status;
end;
$$;

revoke all on function public.request_trainer_link(text) from public;
grant execute on function public.request_trainer_link(text) to authenticated;

create or replace function public.guard_trainer_students_update()
returns trigger
language plpgsql
as $$
begin
  if new.trainer_id is distinct from old.trainer_id
     or new.student_id is distinct from old.student_id then
    raise exception 'Não é permitido alterar participantes do vínculo.';
  end if;

  if old.status = 'revoked' and new.status = 'active' then
    raise exception 'Vínculo revogado exige nova solicitação do aluno.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_trainer_students_update on public.trainer_students;
create trigger trg_guard_trainer_students_update
  before update on public.trainer_students
  for each row
  execute function public.guard_trainer_students_update();

-- Acesso somente leitura do Personal aos treinos de alunos com vínculo ativo
drop policy if exists workouts_select_by_active_trainer on public.workouts;
create policy workouts_select_by_active_trainer on public.workouts
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.trainer_students ts
      where ts.trainer_id = (select auth.uid())
        and ts.student_id = public.workouts.user_id
        and ts.status = 'active'
    )
  );

-- Fichas encaminhadas do Personal para o Aluno
create table if not exists public.assigned_routines (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 80),
  notes text not null default '' check (char_length(notes) <= 500),
  routine_json jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'applied', 'archived')),
  sent_at timestamptz not null default now(),
  applied_at timestamptz
);

create index if not exists assigned_routines_student_status_idx
  on public.assigned_routines (student_id, status, sent_at desc);

create index if not exists assigned_routines_trainer_student_idx
  on public.assigned_routines (trainer_id, student_id, sent_at desc);

alter table public.assigned_routines enable row level security;
alter table public.assigned_routines force row level security;

drop policy if exists assigned_routines_select_participant on public.assigned_routines;
create policy assigned_routines_select_participant on public.assigned_routines
  for select
  to authenticated
  using ((select auth.uid()) in (trainer_id, student_id));

drop policy if exists assigned_routines_insert_active_trainer on public.assigned_routines;
create policy assigned_routines_insert_active_trainer on public.assigned_routines
  for insert
  to authenticated
  with check (
    (select auth.uid()) = trainer_id
    and exists (
      select 1
      from public.trainer_students ts
      where ts.trainer_id = (select auth.uid())
        and ts.student_id = public.assigned_routines.student_id
        and ts.status = 'active'
    )
  );

drop policy if exists assigned_routines_update_student on public.assigned_routines;
create policy assigned_routines_update_student on public.assigned_routines
  for update
  to authenticated
  using ((select auth.uid()) = student_id)
  with check (
    (select auth.uid()) = student_id
    and status in ('applied', 'archived')
  );

drop policy if exists assigned_routines_update_trainer on public.assigned_routines;
create policy assigned_routines_update_trainer on public.assigned_routines
  for update
  to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id);

drop policy if exists assigned_routines_delete_trainer on public.assigned_routines;
create policy assigned_routines_delete_trainer on public.assigned_routines
  for delete
  to authenticated
  using ((select auth.uid()) = trainer_id);

create or replace function public.guard_assigned_routines_update()
returns trigger
language plpgsql
as $$
begin
  if new.trainer_id is distinct from old.trainer_id
     or new.student_id is distinct from old.student_id then
    raise exception 'Não é permitido alterar participantes da ficha.';
  end if;

  if (select auth.uid()) = old.student_id
     and (select auth.uid()) <> old.trainer_id then
    if new.title is distinct from old.title
       or new.notes is distinct from old.notes
       or new.routine_json is distinct from old.routine_json
       or new.sent_at is distinct from old.sent_at then
      raise exception 'Apenas o status da ficha pode ser atualizado pelo aluno.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_assigned_routines_update on public.assigned_routines;
create trigger trg_guard_assigned_routines_update
  before update on public.assigned_routines
  for each row
  execute function public.guard_assigned_routines_update();

-- Biblioteca de modelos reutilizáveis do Personal
create table if not exists public.routine_templates (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(trim(name)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 300),
  routine_json jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists routine_templates_trainer_idx
  on public.routine_templates (trainer_id, updated_at desc);

alter table public.routine_templates enable row level security;
alter table public.routine_templates force row level security;

drop policy if exists routine_templates_select_own on public.routine_templates;
create policy routine_templates_select_own on public.routine_templates
  for select
  to authenticated
  using ((select auth.uid()) = trainer_id);

drop policy if exists routine_templates_insert_own on public.routine_templates;
create policy routine_templates_insert_own on public.routine_templates
  for insert
  to authenticated
  with check ((select auth.uid()) = trainer_id);

drop policy if exists routine_templates_update_own on public.routine_templates;
create policy routine_templates_update_own on public.routine_templates
  for update
  to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id);

drop policy if exists routine_templates_delete_own on public.routine_templates;
create policy routine_templates_delete_own on public.routine_templates
  for delete
  to authenticated
  using ((select auth.uid()) = trainer_id);
