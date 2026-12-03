-- Acesso antecipado ao My Notebook por código (gerado no painel do admin).
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.notebook_access_codes (
  code text primary key,
  note text,
  max_uses int not null default 1 check (max_uses between 1 and 1000),
  uses int not null default 0,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.notebook_access_grants (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  code text references public.notebook_access_codes(code) on delete set null,
  granted_at timestamptz not null default now()
);

create table if not exists public.notebook_code_attempts (
  id bigserial primary key,
  profile_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists notebook_code_attempts_profile on public.notebook_code_attempts (profile_id, created_at);

alter table public.notebook_access_codes enable row level security;
alter table public.notebook_access_grants enable row level security;
alter table public.notebook_code_attempts enable row level security;

create policy notebook_codes_admin_read on public.notebook_access_codes for select using (public.is_insight_admin());
create policy notebook_codes_admin_update on public.notebook_access_codes for update using (public.is_insight_admin()) with check (public.is_insight_admin());
create policy notebook_codes_admin_delete on public.notebook_access_codes for delete using (public.is_insight_admin());
create policy notebook_grants_read on public.notebook_access_grants for select
  using (profile_id = public.current_profile_id() or public.is_insight_admin());
create policy notebook_grants_admin_delete on public.notebook_access_grants for delete using (public.is_insight_admin());

-- acesso: admin, liberação geral, ou quem resgatou um código
create or replace function public.notebook_has_access()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_profile_id() is not null
     and (public.is_insight_admin()
          or coalesce((select is_public from public.notebook_settings where id = 1), false)
          or exists (select 1 from public.notebook_access_grants g where g.profile_id = public.current_profile_id()))
$$;

-- admin gera códigos aleatórios (ex.: NB-7K2QX9MD)
create or replace function public.admin_create_notebook_codes(p_count int default 1, p_note text default null, p_max_uses int default 1)
returns setof text language plpgsql security definer set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text; b bytea; i int; n int := 0;
begin
  if not public.is_insight_admin() then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if p_count is null or p_count < 1 or p_count > 100 then
    raise exception 'Quantidade entre 1 e 100.';
  end if;
  while n < p_count loop
    b := gen_random_bytes(8);
    c := 'NB-';
    for i in 0..7 loop
      c := c || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
    end loop;
    begin
      insert into public.notebook_access_codes (code, note, max_uses, created_by)
      values (c, nullif(trim(p_note), ''), greatest(1, coalesce(p_max_uses, 1)), public.current_profile_id());
      n := n + 1;
      return next c;
    exception when unique_violation then
      -- colisão rara: tenta de novo
    end;
  end loop;
end;
$$;

-- usuário resgata um código
create or replace function public.redeem_notebook_code(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.current_profile_id();
  k text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
  r public.notebook_access_codes;
begin
  if me is null then return 'auth'; end if;
  if exists (select 1 from public.notebook_access_grants where profile_id = me) then return 'ok'; end if;
  if (select count(*) from public.notebook_code_attempts where profile_id = me and created_at > now() - interval '1 hour') >= 10 then
    return 'rate_limited';
  end if;
  if k !~ '^NB-' then k := 'NB-' || k; end if;

  select * into r from public.notebook_access_codes where code = k for update;
  if not found or r.revoked_at is not null then
    insert into public.notebook_code_attempts (profile_id) values (me);
    return 'invalid';
  end if;
  if r.expires_at is not null and r.expires_at < now() then return 'expired'; end if;
  if r.uses >= r.max_uses then return 'exhausted'; end if;

  update public.notebook_access_codes set uses = uses + 1 where code = k;
  insert into public.notebook_access_grants (profile_id, code) values (me, k) on conflict do nothing;
  return 'ok';
end;
$$;

revoke all on function public.admin_create_notebook_codes(int, text, int) from public, anon;
revoke all on function public.redeem_notebook_code(text) from public, anon;
grant execute on function public.admin_create_notebook_codes(int, text, int) to authenticated;
grant execute on function public.redeem_notebook_code(text) to authenticated;
