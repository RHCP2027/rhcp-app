-- Esquema de la app RHCP. Datos protegidos por RLS: solo profesionales habilitados.
-- El paciente accede únicamente por funciones con su token.

create extension if not exists pgcrypto;

create table if not exists professionals (
  email text primary key,
  name text,
  is_admin boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists patients (
  id uuid primary key default gen_random_uuid(),
  token text unique,
  link_active boolean not null default false,
  link_since timestamptz,
  first_name text not null,
  last_name text,
  owner_email text,
  ficha jsonb not null default '{}',
  plan jsonb not null default '{}',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  date date not null default current_date,
  section text not null,
  source text not null default 'profesional',
  kind text not null default 'sesion',
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  created_by text,
  reviewed_at timestamptz,
  reviewed_by text
);
create index if not exists logs_patient_idx on logs(patient_id, created_at);
create index if not exists logs_date_idx on logs(date);

create table if not exists exercises (
  id text primary key,
  name text not null,
  cat text not null,
  modo text,
  how text,
  care text,
  images text[] not null default '{}',
  video text,
  sort int not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists settings (
  id int primary key default 1,
  data jsonb not null default '{}'
);

-- Permisos
create or replace function is_pro() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from professionals where lower(email) = lower(auth.jwt() ->> 'email') and active)
$$;

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from professionals where lower(email) = lower(auth.jwt() ->> 'email') and active and is_admin)
$$;

-- El primer usuario que entra queda como administrador (solo si la lista está vacía).
create or replace function bootstrap_admin() returns boolean
language plpgsql security definer set search_path = public as $$
declare v_email text := lower(auth.jwt() ->> 'email');
begin
  if v_email is null then return false; end if;
  if exists (select 1 from professionals) then return false; end if;
  insert into professionals(email, name, is_admin) values (v_email, v_email, true);
  return true;
end $$;

alter table professionals enable row level security;
alter table patients enable row level security;
alter table logs enable row level security;
alter table exercises enable row level security;
alter table settings enable row level security;

drop policy if exists pro_read on professionals;
create policy pro_read on professionals for select to authenticated using (is_pro() or lower(email) = lower(auth.jwt() ->> 'email'));
drop policy if exists pro_admin on professionals;
create policy pro_admin on professionals for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists pat_all on patients;
-- Todos los profesionales leen, crean y editan; solo administradores eliminan.
drop policy if exists pat_sel on patients;
create policy pat_sel on patients for select to authenticated using (is_pro());
drop policy if exists pat_ins on patients;
create policy pat_ins on patients for insert to authenticated with check (is_pro());
drop policy if exists pat_upd on patients;
create policy pat_upd on patients for update to authenticated using (is_pro()) with check (is_pro());
drop policy if exists pat_del on patients;
create policy pat_del on patients for delete to authenticated using (is_admin());
drop policy if exists log_all on logs;
create policy log_all on logs for all to authenticated using (is_pro()) with check (is_pro());
drop policy if exists ex_all on exercises;
create policy ex_all on exercises for all to authenticated using (is_pro()) with check (is_pro());
drop policy if exists set_all on settings;
create policy set_all on settings for all to authenticated using (is_pro()) with check (is_pro());

revoke all on professionals, patients, logs, exercises, settings from anon;

-- Funciones del paciente (acceso por token)
create or replace function patient_view(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p patients;
begin
  if p_token is null or length(p_token) < 16 then return null; end if;
  select * into p from patients where token = p_token and link_active and not archived;
  if not found then return null; end if;
  return jsonb_build_object(
    'id', p.id,
    'first_name', p.first_name,
    'plan', p.plan,
    'vmax', p.ficha -> 'vmax',
    'logs', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'date', l.date, 'section', l.section, 'kind', l.kind, 'data', l.data, 'created_at', l.created_at) order by l.created_at)
                      from logs l where l.patient_id = p.id and l.created_at > now() - interval '120 days'), '[]'::jsonb),
    'exercises', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'cat', e.cat, 'how', e.how, 'care', e.care, 'images', e.images, 'video', e.video))
                      from exercises e), '[]'::jsonb),
    'settings', coalesce((select s.data - 'internal' from settings s where s.id = 1), '{}'::jsonb)
  );
end $$;

create or replace function patient_add_log(p_token text, p_section text, p_kind text, p_date date, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid; r logs;
begin
  select id into v_id from patients where token = p_token and link_active and not archived;
  if v_id is null then raise exception 'Link inactivo'; end if;
  if p_section <> 'casa' or p_kind not in ('sesion', 'oferta') then raise exception 'Datos inválidos'; end if;
  if octet_length(p_data::text) > 20000 then raise exception 'Registro demasiado grande'; end if;
  if p_date is null or p_date > current_date + 1 or p_date < current_date - 30 then p_date := current_date; end if;
  insert into logs(patient_id, date, section, source, kind, data, created_by)
  values (v_id, p_date, 'casa', 'paciente', p_kind, p_data, 'paciente') returning * into r;
  return to_jsonb(r) - 'reviewed_at' - 'reviewed_by';
end $$;

create or replace function patient_advance(p_token text, p_item text, p_from int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_plan jsonb; v_idx int; v_len int;
begin
  select id, plan into v_id, v_plan from patients where token = p_token and link_active and not archived for update;
  if v_id is null then raise exception 'Link inactivo'; end if;
  select (i - 1)::int, jsonb_array_length(x -> 'ladder') into v_idx, v_len
    from jsonb_array_elements(v_plan -> 'sections' -> 'casa' -> 'items') with ordinality as e(x, i)
    where x ->> 'id' = p_item and (x ->> 'step')::int = p_from;
  if v_idx is null or p_from + 1 >= v_len then return v_plan; end if;
  v_plan := jsonb_set(v_plan, array['sections', 'casa', 'items', v_idx::text, 'step'], to_jsonb(p_from + 1));
  update patients set plan = v_plan, updated_at = now() where id = v_id;
  return v_plan;
end $$;

revoke all on function patient_view(text), patient_add_log(text, text, text, date, jsonb), patient_advance(text, text, int) from public;
grant execute on function patient_view(text), patient_add_log(text, text, text, date, jsonb), patient_advance(text, text, int) to anon, authenticated;
revoke all on function bootstrap_admin() from public, anon;
grant execute on function bootstrap_admin() to authenticated;
grant execute on function is_pro(), is_admin() to authenticated;

-- Imágenes subidas desde la biblioteca
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
drop policy if exists media_write on storage.objects;
create policy media_write on storage.objects for insert to authenticated with check (bucket_id = 'media' and is_pro());
drop policy if exists media_update on storage.objects;
create policy media_update on storage.objects for update to authenticated using (bucket_id = 'media' and is_pro());
drop policy if exists media_delete on storage.objects;
create policy media_delete on storage.objects for delete to authenticated using (bucket_id = 'media' and is_pro());

insert into settings(id, data) values (1, '{}') on conflict (id) do nothing;
