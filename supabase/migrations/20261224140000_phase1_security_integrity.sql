-- ============================================================================
-- Fase 1 do plano de integração Sonnet -> Insight (docs/INTEGRATION_PLAN.md)
-- Segurança e integridade antes de ligar o Sonnet ao feed.
--
--  1. Tópicos privados deixam de ser legíveis pela API (RLS).
--  2. Publicação de nota: o rascunho preparado fica numa tabela só do dono
--     (notebook_publication_drafts) e só vai ao ar no /confirm.
--  3. Despublicar em cascata: nota na lixeira/apagada, parte despublicada/apagada
--     e obra fechada escondem a publicação e o post do feed (sem apagar o post).
--  4. Limite de 3/h e 10/dia vale também quando um rascunho vira post (UPDATE),
--     e o cartão da obra barrado pelo limite fica pendente e sai depois.
--  5. A limpeza do Notebook não apaga do R2 um anexo que ainda é usado.
--  +  author_id e created_at do post não vêm do cliente; reações respeitam a
--     visibilidade do post; o hash de moderação cobre imagem e tags; cartões das
--     obras passam pela moderação; cota de uploads por perfil; índices de FK.
-- ============================================================================

-- ------------------------------------------------------------ 1. tópicos privados
drop policy if exists custom_topics_select_visible on public.custom_topics;
create policy custom_topics_select_visible on public.custom_topics for select
  using (
    (
      moderation_status = 'approved'
      and coalesce(visibility, 'public') <> 'private'
      and coalesce(description_blocks -> 0 ->> 'postVisibility', 'public') <> 'private'
      and coalesce(description_blocks -> 0 -> '_topicMeta' ->> 'visibility', 'public') <> 'private'
    )
    or profile_id = public.current_profile_id()
    or public.is_insight_staff()
  );

-- ------------------------------------------------------------ posts: colunas do servidor
create or replace function public.protect_post_columns()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.blocks is not null
     and jsonb_typeof(new.blocks) = 'array'
     and new.blocks -> 0 ->> 'postVisibility' in ('public', 'private') then
    new.visibility := new.blocks -> 0 ->> 'postVisibility';
  end if;
  if tg_op = 'UPDATE' and current_user in ('authenticated', 'anon') then
    if pg_trigger_depth() <= 1 then
      new.likes_count := old.likes_count;
      new.replies_count := old.replies_count;
      new.reposts_count := old.reposts_count;
      new.views_count := old.views_count;
    end if;
    if not public.is_insight_staff() then
      new.profile_id := old.profile_id;
      new.author_id := old.author_id;
      new.created_at := old.created_at;
    end if;
  end if;
  if tg_op = 'INSERT' and current_user in ('authenticated', 'anon') then
    new.likes_count := 0;
    new.replies_count := 0;
    new.reposts_count := 0;
    new.views_count := 0;
    if not public.is_insight_staff() then
      -- o autor é sempre quem publica e a data é a do servidor
      new.author_id := new.profile_id;
      new.created_at := now();
    end if;
  end if;
  return new;
end;
$$;

-- ------------------------------------------------------------ posts: moderação cobre imagem e tags
create or replace function public.post_moderation_hash(p_content text, p_blocks jsonb, p_image text, p_tags text[])
returns text
language sql
immutable
set search_path to 'public'
as $$
  select public.moderation_text_hash(
    coalesce(p_content, '') || '|img:' || coalesce(p_image, '') || '|tags:' || coalesce(array_to_string(p_tags, ' '), ''),
    p_blocks
  )
$$;

create or replace function public.posts_moderation_guard()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  h text := public.post_moderation_hash(new.content, new.blocks, new.image_url, new.tags);
  who uuid := coalesce(new.author_id, new.profile_id);
  unchanged boolean;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if not public.moderation_enabled() then
    if tg_op = 'INSERT' then
      new.moderation_status := 'approved';
      new.is_nsfw := false;
    else
      new.moderation_status := old.moderation_status;
      new.is_nsfw := old.is_nsfw;
    end if;
    new.moderation_hash := h;
    return new;
  end if;
  if tg_op = 'INSERT' then
    perform public.moderation_rate_guard('post', who);
    new.moderation_status := 'pending';
    new.is_nsfw := false;
    new.moderation_reason := null;
    new.moderation_categories := null;
    new.flagged_at := null;
    new.moderated_at := null;
    new.moderation_hash := h;
    new.announced_at := null;
    perform public.moderation_enqueue('post', new.id::text, who, h);
    return new;
  end if;
  new.moderation_status := old.moderation_status;
  new.is_nsfw := old.is_nsfw;
  new.moderation_reason := old.moderation_reason;
  new.moderation_categories := old.moderation_categories;
  new.flagged_at := old.flagged_at;
  new.moderated_at := old.moderated_at;
  new.announced_at := old.announced_at;
  unchanged := h is not distinct from old.moderation_hash
    -- posts antigos guardam o hash sem imagem e tags: igual a esse, nada mudou
    or (
      old.moderation_hash is not distinct from public.moderation_text_hash(new.content, new.blocks)
      and new.image_url is not distinct from old.image_url
      and new.tags is not distinct from old.tags
    );
  if unchanged then
    new.moderation_hash := h;
  else
    new.moderation_status := 'pending';
    new.moderation_hash := h;
    perform public.moderation_enqueue('post', new.id::text, who, h);
  end if;
  return new;
end;
$$;

-- ------------------------------------------------------------ 4a. limite também na troca de rascunho
create or replace function public.enforce_post_rate_limit()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  owner uuid := coalesce(new.profile_id, new.author_id);
  hour_n int;
  day_n int;
begin
  if owner is null or coalesce(new.is_draft, false) then
    return new;
  end if;
  -- no UPDATE só conta quando um rascunho vira post
  if tg_op = 'UPDATE' and not coalesce(old.is_draft, false) then
    return new;
  end if;
  if exists (select 1 from public.profiles p where p.id = owner and p.role in ('admin', 'moderator')) then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(owner::text, 0));
  select count(*) into hour_n from public.post_rate_log
   where profile_id = owner and created_at > now() - interval '60 minutes';
  if hour_n >= 3 then
    raise exception 'post_rate_hour' using errcode = '42501', hint = 'Limite de 3 posts por hora.';
  end if;
  select count(*) into day_n from public.post_rate_log
   where profile_id = owner and created_at >= public.post_day_start();
  if day_n >= 10 then
    raise exception 'post_rate_day' using errcode = '42501', hint = 'Limite de 10 posts por dia (renova às 03:00).';
  end if;
  insert into public.post_rate_log (profile_id) values (owner);
  return new;
end;
$$;
revoke all on function public.enforce_post_rate_limit() from public, anon, authenticated;

drop trigger if exists posts_rate_limit on public.posts;
create trigger posts_rate_limit
  before insert or update of is_draft on public.posts
  for each row execute function public.enforce_post_rate_limit();

-- ------------------------------------------------------------ reações respeitam o post
drop trigger if exists post_reactions_guard on public.post_reactions;
create trigger post_reactions_guard
  before insert or update of post_id on public.post_reactions
  for each row execute function public.guard_post_interaction();

-- ------------------------------------------------------------ esconder um post (sem apagar)
create or replace function public.notebook_hide_post(p_post uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if p_post is null then
    return;
  end if;
  update public.posts
     set visibility = 'private',
         blocks = case
           when jsonb_typeof(blocks) = 'array' and jsonb_array_length(blocks) > 0
             then jsonb_set(blocks, '{0,postVisibility}', '"private"'::jsonb)
           else blocks
         end
   where id = p_post and visibility is distinct from 'private';
end;
$$;
revoke all on function public.notebook_hide_post(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------ 2. rascunho da publicação
create table if not exists public.notebook_publication_drafts (
  publication_id uuid primary key references public.notebook_publications(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  template text not null default 'markdown' check (template ~ '^[a-z_]{2,32}$'),
  html text not null check (octet_length(html) <= 2000000),
  entries jsonb not null default '{}'::jsonb check (jsonb_typeof(entries) = 'object' and octet_length(entries::text) <= 1000000),
  created_at timestamptz not null default now()
);
create index if not exists notebook_publication_drafts_profile on public.notebook_publication_drafts (profile_id);

create or replace function public.notebook_publication_drafts_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (
    select 1 from public.notebook_publications p
    where p.id = new.publication_id and p.profile_id = new.profile_id
  ) then
    raise exception 'notebook_invalid_publication' using errcode = '42501';
  end if;
  -- as mesmas travas da publicação, já no preparo
  if new.html ~* '(nb-callout--secret|data-secret|\[!segredo\])' then
    raise exception 'notebook_secret_in_publication' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_object_keys(new.entries) k
    join public.notebook_entries e on e.id::text = k
    where e.is_secret or not e.is_public or e.profile_id <> new.profile_id
  ) then
    raise exception 'notebook_secret_entry_in_publication' using errcode = '22023';
  end if;
  new.created_at := now();
  return new;
end;
$$;
drop trigger if exists notebook_publication_drafts_guard on public.notebook_publication_drafts;
create trigger notebook_publication_drafts_guard before insert or update on public.notebook_publication_drafts
  for each row execute function public.notebook_publication_drafts_guard();
revoke execute on function public.notebook_publication_drafts_guard() from public, anon, authenticated;

alter table public.notebook_publication_drafts enable row level security;
drop policy if exists notebook_publication_drafts_owner on public.notebook_publication_drafts;
create policy notebook_publication_drafts_owner on public.notebook_publication_drafts for all
  using (profile_id = public.current_profile_id())
  with check (profile_id = public.current_profile_id() and public.notebook_has_access());
revoke all on public.notebook_publication_drafts from anon;
grant select, insert, update, delete on public.notebook_publication_drafts to authenticated;

-- promove o rascunho e liga ao post, numa transação só (roda com a RLS de quem chama)
create or replace function public.notebook_confirm_publication(p_publication uuid, p_post uuid)
returns void
language plpgsql
security invoker
set search_path to 'public'
as $$
declare
  d public.notebook_publication_drafts;
  pub public.notebook_publications;
begin
  select * into pub from public.notebook_publications
   where id = p_publication and profile_id = public.current_profile_id()
   for update;
  if pub.id is null then
    raise exception 'notebook_invalid_publication' using errcode = '42501';
  end if;
  select * into d from public.notebook_publication_drafts where publication_id = p_publication;
  update public.notebook_publications
     set title = coalesce(d.title, pub.title),
         template = coalesce(d.template, pub.template),
         html = coalesce(d.html, pub.html),
         entries = coalesce(d.entries, pub.entries),
         post_id = p_post,
         is_public = true,
         published_at = coalesce(pub.published_at, now())
   where id = p_publication;
  -- o post anterior não fica com uma versão velha no feed
  if pub.post_id is not null and pub.post_id is distinct from p_post then
    perform public.notebook_hide_post_owned(pub.post_id);
  end if;
  delete from public.notebook_publication_drafts where publication_id = p_publication;
end;
$$;

-- versão chamável pelo dono: só esconde post dele mesmo
create or replace function public.notebook_hide_post_owned(p_post uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if exists (
    select 1 from public.posts p
    where p.id = p_post
      and (p.profile_id = public.current_profile_id() or p.author_id = public.current_profile_id())
  ) then
    perform public.notebook_hide_post(p_post);
  end if;
end;
$$;
revoke all on function public.notebook_hide_post_owned(uuid) from public, anon;
grant execute on function public.notebook_hide_post_owned(uuid) to authenticated;
revoke all on function public.notebook_confirm_publication(uuid, uuid) from public, anon;
grant execute on function public.notebook_confirm_publication(uuid, uuid) to authenticated;

-- despublicar a nota pública (e esconder o post ligado)
create or replace function public.notebook_unpublish_publication(p_publication uuid)
returns void
language plpgsql
security invoker
set search_path to 'public'
as $$
declare
  pid uuid;
begin
  update public.notebook_publications
     set is_public = false
   where id = p_publication and profile_id = public.current_profile_id()
  returning post_id into pid;
  if not found then
    raise exception 'notebook_invalid_publication' using errcode = '42501';
  end if;
  perform public.notebook_hide_post_owned(pid);
  delete from public.notebook_publication_drafts where publication_id = p_publication;
end;
$$;
revoke all on function public.notebook_unpublish_publication(uuid) from public, anon;
grant execute on function public.notebook_unpublish_publication(uuid) to authenticated;

-- ------------------------------------------------------------ 3. despublicar em cascata
-- nota na lixeira ou apagada: a publicação sai do ar e o post some do feed
create or replace function public.notebook_items_unpublish()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r record;
begin
  if tg_op = 'UPDATE' and not (old.archived_at is null and new.archived_at is not null) then
    return new;
  end if;
  for r in
    update public.notebook_publications set is_public = false
     where item_id = old.id and is_public
    returning post_id
  loop
    perform public.notebook_hide_post(r.post_id);
  end loop;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
revoke all on function public.notebook_items_unpublish() from public, anon, authenticated;
drop trigger if exists notebook_items_unpublish on public.notebook_items;
create trigger notebook_items_unpublish
  before update of archived_at or delete on public.notebook_items
  for each row execute function public.notebook_items_unpublish();

-- parte despublicada ou apagada (inclusive pela exclusão da obra, em cascata)
create or replace function public.notebook_work_parts_unpublish()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if tg_op = 'DELETE' then
    perform public.notebook_hide_post(old.post_id);
    return old;
  end if;
  if old.published_at is not null and new.published_at is null then
    perform public.notebook_hide_post(old.post_id);
  end if;
  return new;
end;
$$;
revoke all on function public.notebook_work_parts_unpublish() from public, anon, authenticated;
drop trigger if exists notebook_work_parts_unpublish on public.notebook_work_parts;
create trigger notebook_work_parts_unpublish
  before update of published_at or delete on public.notebook_work_parts
  for each row execute function public.notebook_work_parts_unpublish();

-- obra fechada ou fora do público: os cartões do feed somem
create or replace function public.notebook_works_unpublish()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r record;
begin
  if (old.is_public and not new.is_public)
     or (old.visibility = 'public' and new.visibility <> 'public') then
    for r in select post_id from public.notebook_work_parts where work_id = new.id and post_id is not null loop
      perform public.notebook_hide_post(r.post_id);
    end loop;
  end if;
  return new;
end;
$$;
revoke all on function public.notebook_works_unpublish() from public, anon, authenticated;
drop trigger if exists notebook_works_unpublish on public.notebook_works;
create trigger notebook_works_unpublish
  after update of is_public, visibility on public.notebook_works
  for each row execute function public.notebook_works_unpublish();

-- ------------------------------------------------------------ 4b. cartão da obra pendente
alter table public.notebook_work_parts add column if not exists card_pending boolean not null default false;
create index if not exists notebook_work_parts_card_pending on public.notebook_work_parts (released_at)
  where card_pending and post_id is null;

create or replace function public.notebook_release_parts(p_work uuid default null)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r record;
  n integer := 0;
  label text;
  url text;
  pid uuid;
  excerpt text;
  card jsonb;
  body text;
  mod_on boolean := public.moderation_enabled();
begin
  for r in
    select p.id, p.title, p.work_id, p.html, p.words, p.released_at, w.profile_id, w.title as work_title, w.kind, w.to_feed,
           w.visibility, w.cover_url, w.cover_color, w.genre
      from public.notebook_work_parts p
      join public.notebook_works w on w.id = p.work_id
     where w.is_public
       and (p_work is null or p.work_id = p_work)
       and (
         (p.released_at is null and p.published_at is not null and p.published_at <= now())
         -- cartão barrado pelo limite de posts: tenta de novo por até 2 dias
         or (p.card_pending and p.post_id is null and p.released_at > now() - interval '2 days')
       )
     order by p.published_at, p.position
     limit 200
     for update of p skip locked
  loop
    label := case r.kind when 'livro' then 'capítulo' when 'poesia' then 'poema' when 'contos' then 'conto'
                         when 'cronicas' then 'crônica' when 'artigos' then 'artigo' when 'roteiro' then 'cena' else 'parte' end;
    url := '/obra/' || r.work_id || '/' || r.id;

    if r.released_at is null then
      update public.notebook_work_parts set released_at = now() where id = r.id;
      n := n + 1;
      -- avisa quem segue a obra (e, se for só para seguidores, só quem segue o autor)
      insert into public.notifications (recipient_id, actor_id, type, content_preview, message, url)
      select f.profile_id, r.profile_id, 'work_part', left(r.title, 120), left('Novo ' || label || ' de ' || r.work_title, 160), url
        from public.notebook_work_follows f
       where f.work_id = r.work_id and f.profile_id <> r.profile_id
         and (r.visibility <> 'followers' or exists (
           select 1 from public.follows fo where fo.follower_id = f.profile_id and fo.following_id = r.profile_id
         ));
    end if;

    if r.to_feed and r.visibility = 'public' and r.cover_url is not null then
      excerpt := btrim(regexp_replace(regexp_replace(regexp_replace(coalesce(r.html, ''), '<(br|/p|/h[1-6]|/li|/blockquote)[^>]*>', ' ', 'gi'), '<[^>]+>', '', 'g'), '\s+', ' ', 'g'));
      excerpt := replace(replace(replace(replace(replace(excerpt, '&nbsp;', ' '), '&lt;', '<'), '&gt;', '>'), '&quot;', '"'), '&amp;', '&');
      if char_length(excerpt) > 420 then
        excerpt := regexp_replace(left(excerpt, 420), '\s+\S*$', '') || '…';
      end if;
      body := 'Novo ' || label || ' de ' || r.work_title || ': ' || r.title;
      card := jsonb_build_array(jsonb_build_object(
        'id', 'obra-' || r.id,
        'type', 'work_part',
        'workId', r.work_id,
        'partId', r.id,
        'workTitle', r.work_title,
        'partTitle', r.title,
        'label', label,
        'genre', coalesce(r.genre, ''),
        'cover', r.cover_url,
        'coverColor', r.cover_color,
        'excerpt', excerpt,
        'words', coalesce(r.words, 0),
        'url', url
      ));
      begin
        insert into public.posts (author_id, profile_id, content, blocks, tags, visibility, moderation_status, moderation_hash, is_nsfw)
        values (
          r.profile_id, r.profile_id, body, card, array['obra']::text[], 'public',
          case when mod_on then 'pending' else 'approved' end,
          public.post_moderation_hash(body, card, null, array['obra']::text[]),
          false
        )
        returning id into pid;
        if mod_on then
          perform public.moderation_enqueue('post', pid::text, r.profile_id, public.post_moderation_hash(body, card, null, array['obra']::text[]));
        end if;
        update public.notebook_work_parts set post_id = pid, card_pending = false where id = r.id;
      exception when others then
        -- limite de posts: o cartão sai depois; outro erro: desiste do cartão
        update public.notebook_work_parts
           set card_pending = (sqlerrm in ('post_rate_hour', 'post_rate_day'))
         where id = r.id;
      end;
    elsif r.released_at is not null then
      update public.notebook_work_parts set card_pending = false where id = r.id;
    end if;
  end loop;
  return n;
end;
$$;

-- ------------------------------------------------------------ 5. anexo ainda em uso não sai do R2
create or replace function public.notebook_asset_in_use(p_asset uuid, p_key text, p_cut timestamptz)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select p_key is not null and (
    exists (
      select 1 from public.notebook_items i
       where (i.archived_at is null or i.archived_at >= p_cut)
         and (
           p_asset::text = any(coalesce(i.media_refs::text[], '{}'))
           or strpos(coalesce(i.content, ''), p_key) > 0
           or strpos(coalesce(i.data::text, ''), p_key) > 0
           or strpos(coalesce(i.blocks::text, ''), p_key) > 0
         )
    )
    or exists (select 1 from public.notebook_canvas_nodes c where c.asset_id = p_asset or strpos(coalesce(c.url, ''), p_key) > 0 or strpos(coalesce(c.extra::text, ''), p_key) > 0)
    or exists (select 1 from public.notebook_entries e where (e.deleted_at is null or e.deleted_at >= p_cut) and strpos(coalesce(e.image_url, ''), p_key) > 0)
    or exists (select 1 from public.notebook_works w where strpos(coalesce(w.cover_url, ''), p_key) > 0)
    or exists (select 1 from public.notebook_work_parts wp where strpos(wp.html, p_key) > 0)
    or exists (select 1 from public.notebook_publications np where strpos(np.html, p_key) > 0)
    or exists (select 1 from public.posts po where strpos(coalesce(po.image_url, ''), p_key) > 0 or strpos(coalesce(po.blocks::text, ''), p_key) > 0)
  )
$$;
revoke all on function public.notebook_asset_in_use(uuid, text, timestamptz) from public, anon, authenticated;

create or replace function public.notebook_purge_trash(p_days integer default 30)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  cut timestamptz := now() - make_interval(days => greatest(p_days, 1));
  n_items integer;
  n_entries integer;
  n_cats integer;
  n_sources integer;
  n_quotes integer;
  n_assets integer;
  n_kept integer;
begin
  -- anexos das notas que vão sumir entram na lixeira de anexos, menos os usados em outro lugar
  update public.notebook_assets a set deleted_at = now()
  where a.deleted_at is null
    and a.item_id in (select id from public.notebook_items where archived_at < cut)
    and not public.notebook_asset_in_use(a.id, a.r2_key, cut);

  -- anexo vencido que voltou a ser usado (reaproveitado, nota restaurada): fica
  update public.notebook_assets a set deleted_at = null
  where a.deleted_at < cut and public.notebook_asset_in_use(a.id, a.r2_key, cut);
  get diagnostics n_kept = row_count;

  -- só as raízes da lixeira: os filhos vão junto (on delete cascade)
  delete from public.notebook_items i
  where i.archived_at < cut
    and not exists (select 1 from public.notebook_items p where p.id = i.parent_id and p.archived_at is not null);
  get diagnostics n_items = row_count;

  delete from public.notebook_entries where deleted_at < cut;
  get diagnostics n_entries = row_count;
  delete from public.notebook_codex_categories where deleted_at < cut;
  get diagnostics n_cats = row_count;
  delete from public.notebook_source_quotes where deleted_at < cut;
  get diagnostics n_quotes = row_count;
  delete from public.notebook_sources where deleted_at < cut;
  get diagnostics n_sources = row_count;

  select count(*) into n_assets from public.notebook_assets where deleted_at < cut;
  return jsonb_build_object('items', n_items, 'entries', n_entries, 'categories', n_cats, 'sources', n_sources,
                            'quotes', n_quotes, 'assets_due', n_assets, 'assets_kept', n_kept);
end;
$$;
revoke all on function public.notebook_purge_trash(integer) from public, anon, authenticated;
grant execute on function public.notebook_purge_trash(integer) to service_role;

-- ------------------------------------------------------------ cota de uploads por perfil
create or replace function public.register_media_upload(p_r2_key text, p_size bigint, p_content_type text default null, p_original bigint default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  me public.profiles;
  lim bigint;
  day_n int;
  day_bytes bigint;
  total_bytes bigint;
begin
  select * into me from public.profiles where user_id = auth.uid() or id = auth.uid() limit 1;
  if me.id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_r2_key is null or p_r2_key not like 'users/' || auth.uid()::text || '/%' then
    raise exception 'invalid_key' using errcode = '42501';
  end if;
  lim := public.contributor_upload_limit(me.contributor_level, me.role);
  if p_size is null or p_size <= 0 or p_size > lim then
    raise exception 'post_media_quota_exceeded' using errcode = '22023',
      detail = format('limite do nível: %s bytes', lim);
  end if;
  if coalesce(me.role, '') not in ('admin', 'moderator') then
    -- um registro por vez por pessoa (sem corrida entre abas)
    perform pg_advisory_xact_lock(hashtextextended('media:' || me.id::text, 0));
    select count(*), coalesce(sum(size_bytes), 0) into day_n, day_bytes
      from public.media_uploads where profile_id = me.id and created_at > now() - interval '24 hours';
    if day_n >= 200 or day_bytes + p_size > 1073741824 then
      raise exception 'media_daily_quota' using errcode = '22023',
        hint = 'Limite de 200 envios ou 1 GB em 24 horas.';
    end if;
    select coalesce(sum(size_bytes), 0) into total_bytes from public.media_uploads where profile_id = me.id;
    if total_bytes + p_size > 3221225472 then
      raise exception 'media_total_quota' using errcode = '22023',
        hint = 'Limite de 3 GB de mídia por conta.';
    end if;
  end if;
  insert into public.media_uploads (profile_id, r2_key, size_bytes, content_type, original_bytes)
  values (me.id, p_r2_key, p_size, p_content_type, p_original);
  return jsonb_build_object('limit', lim, 'level', coalesce(me.contributor_level, 0));
end;
$$;
create index if not exists media_uploads_profile_created on public.media_uploads (profile_id, created_at desc);

-- ------------------------------------------------------------ índices de FK e do feed
create index if not exists notebook_publications_post on public.notebook_publications (post_id) where post_id is not null;
create index if not exists notebook_work_parts_post on public.notebook_work_parts (post_id) where post_id is not null;
create index if not exists notebook_work_parts_item_fk on public.notebook_work_parts (item_id) where item_id is not null;
create index if not exists posts_created_id on public.posts (created_at desc, id desc);

-- ------------------------------------------------------------ Sonnet para os donos de tópicos de escrita
-- (pré-requisito da migração do modelo 'writing' na Fase 3)
insert into public.notebook_access_grants (profile_id)
select distinct t.profile_id from public.custom_topics t
 where t.profile_id is not null and (t.template_type = 'writing' or t.notebook_item_id is not null)
on conflict (profile_id) do nothing;
