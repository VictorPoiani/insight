-- ============================================================================
-- Obras publicadas: livros, poesia, contos e o resto no MESMO formato.
--
--   notebook_works            a obra (capa, sinopse, tipo, status, feed sim/não)
--   notebook_work_parts       cada parte (capítulo, poema, conto) congelada como
--                             HTML limpo; sai quando published_at <= now()
--   notebook_work_follows     quem segue a obra (aviso a cada parte nova)
--   notebook_reading_progress onde cada leitor parou
--   notebook_bookmarks        marcadores do leitor (trecho + nota)
--   notebook_work_comments    comentários no fim de cada parte
--   notebook_showcases        vitrine no perfil do autor
--
-- O público lê só estas tabelas, nunca o Notebook. A cópia é montada no
-- servidor (segredos do autor saem lá) e a trava abaixo confere de novo.
-- notebook_release_parts() solta as partes agendadas: aviso aos seguidores e,
-- se o autor quiser, um post no feed. Roda pelo pg_cron a cada 5 minutos e
-- logo depois de cada publicação.
-- ============================================================================

alter table public.notifications add column if not exists url text;
alter table public.notifications drop constraint if exists notifications_url_check;
alter table public.notifications add constraint notifications_url_check check (url is null or (url ~ '^/[A-Za-z0-9]' and char_length(url) <= 300));

create table if not exists public.notebook_works (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid references public.notebook_items(id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  kind text not null default 'livro' check (kind in ('livro', 'poesia', 'contos', 'cronicas', 'artigos', 'roteiro', 'outro')),
  synopsis text not null default '' check (char_length(synopsis) <= 4000),
  cover_url text check (cover_url is null or (cover_url ~ '^https://' and char_length(cover_url) <= 1000)),
  cover_color text check (cover_color is null or cover_color ~ '^#[0-9a-fA-F]{6}$'),
  genre text not null default '' check (char_length(genre) <= 60),
  status text not null default 'andamento' check (status in ('andamento', 'completo', 'pausa')),
  to_feed boolean not null default true,
  is_public boolean not null default false,
  site_origin text check (site_origin is null or site_origin ~ '^https?://[A-Za-z0-9.:-]+$'),
  followers_count integer not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists notebook_works_item on public.notebook_works (item_id) where item_id is not null;
create index if not exists notebook_works_profile on public.notebook_works (profile_id, updated_at desc);

create table if not exists public.notebook_work_parts (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.notebook_works(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid references public.notebook_items(id) on delete set null,
  position integer not null default 0,
  title text not null check (char_length(title) between 1 and 300),
  html text not null check (octet_length(html) <= 2000000),
  entries jsonb not null default '{}'::jsonb check (jsonb_typeof(entries) = 'object' and octet_length(entries::text) <= 1000000),
  words integer not null default 0,
  -- null = ainda não saiu; no futuro = agendada
  published_at timestamptz,
  released_at timestamptz,
  post_id uuid references public.posts(id) on delete set null,
  -- updated_at da nota quando a cópia foi feita ("mudanças não publicadas")
  source_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists notebook_work_parts_item on public.notebook_work_parts (work_id, item_id) where item_id is not null;
create index if not exists notebook_work_parts_work on public.notebook_work_parts (work_id, position);
create index if not exists notebook_work_parts_release on public.notebook_work_parts (published_at) where released_at is null and published_at is not null;

create table if not exists public.notebook_work_follows (
  work_id uuid not null references public.notebook_works(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (work_id, profile_id)
);
create index if not exists notebook_work_follows_profile on public.notebook_work_follows (profile_id, created_at desc);

create table if not exists public.notebook_reading_progress (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  work_id uuid not null references public.notebook_works(id) on delete cascade,
  part_id uuid not null references public.notebook_work_parts(id) on delete cascade,
  ratio real not null default 0 check (ratio >= 0 and ratio <= 1),
  updated_at timestamptz not null default now(),
  primary key (profile_id, work_id)
);
create index if not exists notebook_reading_progress_recent on public.notebook_reading_progress (profile_id, updated_at desc);

create table if not exists public.notebook_bookmarks (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  work_id uuid not null references public.notebook_works(id) on delete cascade,
  part_id uuid not null references public.notebook_work_parts(id) on delete cascade,
  quote text not null default '' check (char_length(quote) <= 600),
  note text not null default '' check (char_length(note) <= 1000),
  ratio real not null default 0 check (ratio >= 0 and ratio <= 1),
  created_at timestamptz not null default now()
);
create index if not exists notebook_bookmarks_profile on public.notebook_bookmarks (profile_id, created_at desc);
create index if not exists notebook_bookmarks_part on public.notebook_bookmarks (profile_id, part_id);

create table if not exists public.notebook_work_comments (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.notebook_works(id) on delete cascade,
  part_id uuid not null references public.notebook_work_parts(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.notebook_work_comments(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists notebook_work_comments_part on public.notebook_work_comments (part_id, created_at);
create index if not exists notebook_work_comments_profile on public.notebook_work_comments (profile_id, created_at desc);

create table if not exists public.notebook_showcases (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  title text not null default 'Obras' check (char_length(title) between 1 and 60),
  work_ids uuid[] not null default '{}' check (cardinality(work_ids) <= 24),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------ travas
create or replace function public.notebook_works_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    new.profile_id := old.profile_id;
    new.created_at := old.created_at;
    -- só o gatilho dos seguidores (update vindo de outro gatilho) mexe na contagem
    if pg_trigger_depth() <= 1 then
      new.followers_count := old.followers_count;
    end if;
  else
    new.followers_count := 0;
  end if;
  if new.item_id is not null and not exists (
    select 1 from public.notebook_items i where i.id = new.item_id and i.profile_id = new.profile_id
  ) then
    raise exception 'notebook_invalid_item' using errcode = '42501';
  end if;
  if new.is_public and new.published_at is null then
    new.published_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists notebook_works_guard on public.notebook_works;
create trigger notebook_works_guard before insert or update on public.notebook_works
  for each row execute function public.notebook_works_guard();

create or replace function public.notebook_work_parts_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  owner uuid;
begin
  select w.profile_id into owner from public.notebook_works w where w.id = new.work_id;
  if owner is null then
    raise exception 'notebook_invalid_work' using errcode = '42501';
  end if;
  new.profile_id := owner;
  if tg_op = 'UPDATE' then
    new.work_id := old.work_id;
    new.created_at := old.created_at;
    -- quem solta a parte (aviso + feed) é só o servidor
    if current_user in ('authenticated', 'anon') then
      new.released_at := old.released_at;
      new.post_id := old.post_id;
    end if;
  elsif current_user in ('authenticated', 'anon') then
    new.released_at := null;
    new.post_id := null;
  end if;
  if new.item_id is not null and not exists (
    select 1 from public.notebook_items i where i.id = new.item_id and i.profile_id = owner
  ) then
    raise exception 'notebook_invalid_item' using errcode = '42501';
  end if;
  if new.html ~* '(nb-callout--secret|data-secret|\[!segredo\])' then
    raise exception 'notebook_secret_in_publication' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_object_keys(new.entries) k
    join public.notebook_entries e on e.id::text = k
    where e.is_secret or not e.is_public or e.profile_id <> owner
  ) then
    raise exception 'notebook_secret_entry_in_publication' using errcode = '22023';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists notebook_work_parts_guard on public.notebook_work_parts;
create trigger notebook_work_parts_guard before insert or update on public.notebook_work_parts
  for each row execute function public.notebook_work_parts_guard();

-- uma parte está no ar quando a obra é pública e a data chegou
create or replace function public.notebook_part_visible(p_part uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.notebook_work_parts p
    join public.notebook_works w on w.id = p.work_id
    where p.id = p_part and w.is_public and p.published_at is not null and p.published_at <= now()
  )
$$;

create or replace function public.notebook_work_public(p_work uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.notebook_works w where w.id = p_work and w.is_public)
$$;

create or replace function public.notebook_work_follows_count()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.notebook_works w
     set followers_count = (select count(*) from public.notebook_work_follows f where f.work_id = w.id)
   where w.id = coalesce(new.work_id, old.work_id);
  return null;
end;
$$;
drop trigger if exists notebook_work_follows_count on public.notebook_work_follows;
create trigger notebook_work_follows_count after insert or delete on public.notebook_work_follows
  for each row execute function public.notebook_work_follows_count();

-- comentário: limite de ritmo e aviso ao autor (e a quem foi respondido)
create or replace function public.notebook_work_comments_after()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  w record;
  p record;
  parent_owner uuid;
  link text;
begin
  select id, profile_id, title into w from public.notebook_works where id = new.work_id;
  select id, title into p from public.notebook_work_parts where id = new.part_id;
  link := '/obra/' || new.work_id || '/' || new.part_id || '#comentarios';
  if w.profile_id <> new.profile_id then
    insert into public.notifications (recipient_id, actor_id, type, content_preview, message, url)
    values (w.profile_id, new.profile_id, 'work_comment', left(new.body, 120), left(p.title || ' · ' || w.title, 160), link);
  end if;
  if new.parent_id is not null then
    select profile_id into parent_owner from public.notebook_work_comments where id = new.parent_id;
    if parent_owner is not null and parent_owner <> new.profile_id and parent_owner <> w.profile_id then
      insert into public.notifications (recipient_id, actor_id, type, content_preview, message, url)
      values (parent_owner, new.profile_id, 'work_comment', left(new.body, 120), left(p.title || ' · ' || w.title, 160), link);
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists notebook_work_comments_after on public.notebook_work_comments;
create trigger notebook_work_comments_after after insert on public.notebook_work_comments
  for each row execute function public.notebook_work_comments_after();

create or replace function public.notebook_work_comments_before()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  new.created_at := now();
  select work_id into new.work_id from public.notebook_work_parts where id = new.part_id;
  if new.parent_id is not null and not exists (
    select 1 from public.notebook_work_comments c where c.id = new.parent_id and c.part_id = new.part_id and c.parent_id is null
  ) then
    raise exception 'notebook_invalid_parent' using errcode = '22023';
  end if;
  if (select count(*) from public.notebook_work_comments c
       where c.profile_id = new.profile_id and c.created_at > now() - interval '10 minutes') >= 15 then
    raise exception 'notebook_comment_rate' using errcode = '42501', hint = 'Muitos comentários em pouco tempo.';
  end if;
  return new;
end;
$$;
drop trigger if exists notebook_work_comments_before on public.notebook_work_comments;
create trigger notebook_work_comments_before before insert on public.notebook_work_comments
  for each row execute function public.notebook_work_comments_before();

-- ------------------------------------------------------------ soltar partes
create or replace function public.notebook_release_parts(p_work uuid default null)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  r record;
  n integer := 0;
  label text;
  url text;
  full_url text;
  pid uuid;
  esc_work text;
  esc_part text;
begin
  for r in
    select p.id, p.title, p.work_id, w.profile_id, w.title as work_title, w.kind, w.to_feed, w.site_origin
      from public.notebook_work_parts p
      join public.notebook_works w on w.id = p.work_id
     where p.released_at is null
       and p.published_at is not null
       and p.published_at <= now()
       and w.is_public
       and (p_work is null or p.work_id = p_work)
     order by p.published_at, p.position
     limit 200
     for update of p skip locked
  loop
    update public.notebook_work_parts set released_at = now() where id = r.id;
    n := n + 1;
    label := case r.kind when 'livro' then 'capítulo' when 'poesia' then 'poema' when 'contos' then 'conto'
                         when 'cronicas' then 'crônica' when 'artigos' then 'artigo' when 'roteiro' then 'cena' else 'parte' end;
    url := '/obra/' || r.work_id || '/' || r.id;

    -- quem segue a obra fica sabendo
    insert into public.notifications (recipient_id, actor_id, type, content_preview, message, url)
    select f.profile_id, r.profile_id, 'work_part', left(r.title, 120), left('Novo ' || label || ' de ' || r.work_title, 160), url
      from public.notebook_work_follows f
     where f.work_id = r.work_id and f.profile_id <> r.profile_id;

    -- post no feed (opcional), com o link para a parte
    if r.to_feed then
      full_url := coalesce(r.site_origin, 'https://www.insight.app.br') || url;
      esc_work := replace(replace(replace(r.work_title, '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
      esc_part := replace(replace(replace(r.title, '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
      begin
        insert into public.posts (author_id, profile_id, content, blocks, tags, visibility, moderation_status, is_nsfw)
        values (
          r.profile_id, r.profile_id,
          'Novo ' || label || ' de ' || r.work_title || ': ' || r.title || E'\n' || full_url,
          jsonb_build_array(jsonb_build_object(
            'id', 'obra-' || r.id,
            'type', 'paragraph',
            'html', '<p>Novo ' || label || ' de <strong>' || esc_work || '</strong>: <em>' || esc_part || '</em></p><p><a href="' || full_url || '">' || full_url || '</a></p>'
          )),
          array['obra']::text[], 'public', 'approved', false
        )
        returning id into pid;
        update public.notebook_work_parts set post_id = pid where id = r.id;
      exception when others then
        -- limite de posts do autor: a parte sai mesmo assim, só sem post
        null;
      end;
    end if;
  end loop;
  return n;
end;
$$;
revoke execute on function public.notebook_release_parts(uuid) from public, anon, authenticated;
grant execute on function public.notebook_release_parts(uuid) to service_role;

revoke execute on function public.notebook_works_guard() from public, anon, authenticated;
revoke execute on function public.notebook_work_parts_guard() from public, anon, authenticated;
revoke execute on function public.notebook_work_follows_count() from public, anon, authenticated;
revoke execute on function public.notebook_work_comments_after() from public, anon, authenticated;
revoke execute on function public.notebook_work_comments_before() from public, anon, authenticated;

-- ------------------------------------------------------------ RLS
alter table public.notebook_works enable row level security;
alter table public.notebook_work_parts enable row level security;
alter table public.notebook_work_follows enable row level security;
alter table public.notebook_reading_progress enable row level security;
alter table public.notebook_bookmarks enable row level security;
alter table public.notebook_work_comments enable row level security;
alter table public.notebook_showcases enable row level security;

drop policy if exists notebook_works_owner on public.notebook_works;
drop policy if exists notebook_works_public on public.notebook_works;
create policy notebook_works_owner on public.notebook_works for all
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()) and (select public.notebook_has_access()));
create policy notebook_works_public on public.notebook_works for select using (is_public);

drop policy if exists notebook_work_parts_owner on public.notebook_work_parts;
drop policy if exists notebook_work_parts_public on public.notebook_work_parts;
create policy notebook_work_parts_owner on public.notebook_work_parts for all
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()) and (select public.notebook_has_access()));
create policy notebook_work_parts_public on public.notebook_work_parts for select
  using (published_at is not null and published_at <= now() and public.notebook_work_public(work_id));

drop policy if exists notebook_work_follows_own on public.notebook_work_follows;
drop policy if exists notebook_work_follows_insert on public.notebook_work_follows;
create policy notebook_work_follows_own on public.notebook_work_follows for select
  using (profile_id = (select public.current_profile_id()));
create policy notebook_work_follows_insert on public.notebook_work_follows for insert
  with check (profile_id = (select public.current_profile_id()) and public.notebook_work_public(work_id));
drop policy if exists notebook_work_follows_delete on public.notebook_work_follows;
create policy notebook_work_follows_delete on public.notebook_work_follows for delete
  using (profile_id = (select public.current_profile_id()));

drop policy if exists notebook_reading_progress_own on public.notebook_reading_progress;
create policy notebook_reading_progress_own on public.notebook_reading_progress for all
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()) and public.notebook_part_visible(part_id));

drop policy if exists notebook_bookmarks_own on public.notebook_bookmarks;
create policy notebook_bookmarks_own on public.notebook_bookmarks for all
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()) and public.notebook_part_visible(part_id));

drop policy if exists notebook_work_comments_read on public.notebook_work_comments;
drop policy if exists notebook_work_comments_insert on public.notebook_work_comments;
drop policy if exists notebook_work_comments_delete on public.notebook_work_comments;
create policy notebook_work_comments_read on public.notebook_work_comments for select
  using (public.notebook_part_visible(part_id));
create policy notebook_work_comments_insert on public.notebook_work_comments for insert
  with check (profile_id = (select public.current_profile_id()) and public.notebook_part_visible(part_id));
create policy notebook_work_comments_delete on public.notebook_work_comments for delete
  using (
    profile_id = (select public.current_profile_id())
    or exists (select 1 from public.notebook_works w where w.id = work_id and w.profile_id = (select public.current_profile_id()))
    or (select public.is_insight_staff())
  );

drop policy if exists notebook_showcases_read on public.notebook_showcases;
drop policy if exists notebook_showcases_own on public.notebook_showcases;
create policy notebook_showcases_read on public.notebook_showcases for select using (true);
create policy notebook_showcases_own on public.notebook_showcases for all
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()));

grant select on public.notebook_works, public.notebook_work_parts, public.notebook_work_comments, public.notebook_showcases to anon, authenticated;
grant insert, update, delete on public.notebook_works, public.notebook_work_parts to authenticated;
grant select, insert, delete on public.notebook_work_follows to authenticated;
grant select, insert, update, delete on public.notebook_reading_progress, public.notebook_bookmarks, public.notebook_showcases to authenticated;
grant insert, delete on public.notebook_work_comments to authenticated;
revoke all on public.notebook_work_follows, public.notebook_reading_progress, public.notebook_bookmarks from anon;

-- partes agendadas saem sozinhas
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'notebook-release-parts';
    perform cron.schedule('notebook-release-parts', '*/5 * * * *', 'select public.notebook_release_parts(null)');
  end if;
end;
$$;
