-- ============================================================================
-- Vitrine das obras + tópicos de planejamento editados no Sonnet
--
-- Obras:
--   * visibilidade: 'public' (todos os logados, aparece em Leituras e no feed),
--     'followers' (só quem segue o autor) e 'link' (qualquer logado com o link,
--     fora das listas e do feed);
--   * só quem está logado lê (obra, partes, comentários);
--   * ir para o feed exige capa; o post vira um cartão do capítulo
--     (bloco 'work_part': capa, título, prévia e botão Ler).
--
-- Tópicos de planejamento (dieta, hábitos, metas, tarefas, roadmap, mapa mental):
--   * o tópico aponta para uma nota do Sonnet (custom_topics.notebook_item_id);
--   * o que se edita na nota vai sozinho para o tópico (gatilho abaixo);
--   * os tópicos que já existiam viram notas no Sonnet do dono.
-- ============================================================================

-- ------------------------------------------------------------ obras: visibilidade
alter table public.notebook_works
  add column if not exists visibility text not null default 'public';
alter table public.notebook_works drop constraint if exists notebook_works_visibility_check;
alter table public.notebook_works
  add constraint notebook_works_visibility_check check (visibility in ('public', 'followers', 'link'));

-- quem pode ler esta obra agora
create or replace function public.notebook_work_readable(p_work uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.current_profile_id() is not null and exists (
    select 1 from public.notebook_works w
    where w.id = p_work
      and (
        w.profile_id = public.current_profile_id()
        or public.is_insight_staff()
        or (
          w.is_public
          and (
            w.visibility in ('public', 'link')
            or (w.visibility = 'followers' and exists (
              select 1 from public.follows f
              where f.follower_id = public.current_profile_id() and f.following_id = w.profile_id
            ))
          )
        )
      )
  )
$$;
grant execute on function public.notebook_work_readable(uuid) to authenticated;

-- as funções antigas passam a seguir a mesma regra (usadas nas políticas de partes,
-- comentários e seguidores da obra)
create or replace function public.notebook_work_public(p_work uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.notebook_work_readable(p_work)
$$;

create or replace function public.notebook_part_visible(p_part uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from public.notebook_work_parts p
    where p.id = p_part and p.published_at is not null and p.published_at <= now()
      and public.notebook_work_readable(p.work_id)
  )
$$;

drop policy if exists notebook_works_public on public.notebook_works;
create policy notebook_works_public on public.notebook_works for select
  using (public.notebook_work_readable(id));

-- feed só com capa e só para obra pública
create or replace function public.notebook_works_feed_rule()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.to_feed and (new.cover_url is null or new.visibility <> 'public') then
    new.to_feed := false;
  end if;
  return new;
end;
$$;
drop trigger if exists notebook_works_feed_rule on public.notebook_works;
create trigger notebook_works_feed_rule before insert or update on public.notebook_works
  for each row execute function public.notebook_works_feed_rule();
update public.notebook_works set to_feed = false where to_feed and (cover_url is null or visibility <> 'public');

-- ------------------------------------------------------------ obras: cartão no feed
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
begin
  for r in
    select p.id, p.title, p.work_id, p.html, p.words, w.profile_id, w.title as work_title, w.kind, w.to_feed,
           w.visibility, w.cover_url, w.cover_color, w.genre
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

    -- avisa quem segue a obra (e, se for só para seguidores, só quem segue o autor)
    insert into public.notifications (recipient_id, actor_id, type, content_preview, message, url)
    select f.profile_id, r.profile_id, 'work_part', left(r.title, 120), left('Novo ' || label || ' de ' || r.work_title, 160), url
      from public.notebook_work_follows f
     where f.work_id = r.work_id and f.profile_id <> r.profile_id
       and (r.visibility <> 'followers' or exists (
         select 1 from public.follows fo where fo.follower_id = f.profile_id and fo.following_id = r.profile_id
       ));

    if r.to_feed and r.visibility = 'public' and r.cover_url is not null then
      excerpt := btrim(regexp_replace(regexp_replace(regexp_replace(coalesce(r.html, ''), '<(br|/p|/h[1-6]|/li|/blockquote)[^>]*>', ' ', 'gi'), '<[^>]+>', '', 'g'), '\s+', ' ', 'g'));
      excerpt := replace(replace(replace(replace(replace(excerpt, '&nbsp;', ' '), '&lt;', '<'), '&gt;', '>'), '&quot;', '"'), '&amp;', '&');
      if char_length(excerpt) > 420 then
        excerpt := regexp_replace(left(excerpt, 420), '\s+\S*$', '') || '…';
      end if;
      begin
        insert into public.posts (author_id, profile_id, content, blocks, tags, visibility, moderation_status, is_nsfw)
        values (
          r.profile_id, r.profile_id,
          'Novo ' || label || ' de ' || r.work_title || ': ' || r.title,
          jsonb_build_array(jsonb_build_object(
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
          )),
          array['obra']::text[], 'public', 'approved', false
        )
        returning id into pid;
        update public.notebook_work_parts set post_id = pid where id = r.id;
      exception when others then
        null;
      end;
    end if;
  end loop;
  return n;
end;
$$;

-- ------------------------------------------------------------ tópicos ligados ao Sonnet
alter table public.custom_topics
  add column if not exists notebook_item_id uuid references public.notebook_items(id) on delete set null;
create unique index if not exists custom_topics_notebook_item on public.custom_topics (notebook_item_id)
  where notebook_item_id is not null;

-- o tópico só pode apontar para uma nota do próprio dono
create or replace function public.custom_topics_check_note()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.notebook_item_id is not null
     and (tg_op = 'INSERT' or new.notebook_item_id is distinct from old.notebook_item_id)
     and not exists (
       select 1 from public.notebook_items i
       where i.id = new.notebook_item_id and i.profile_id = new.profile_id
     ) then
    raise exception 'topic_invalid_note' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists custom_topics_check_note on public.custom_topics;
create trigger custom_topics_check_note before insert or update of notebook_item_id on public.custom_topics
  for each row execute function public.custom_topics_check_note();

-- editou a nota no Sonnet: o tópico mostra o mesmo
create or replace function public.notebook_items_sync_topic()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.data is distinct from old.data then
    update public.custom_topics t
       set workspace_data = new.data
     where t.notebook_item_id = new.id and t.profile_id = new.profile_id
       and t.workspace_data is distinct from new.data;
  end if;
  return new;
end;
$$;
drop trigger if exists notebook_items_sync_topic on public.notebook_items;
create trigger notebook_items_sync_topic after update of data on public.notebook_items
  for each row execute function public.notebook_items_sync_topic();

-- os tópicos de planejamento que já existem viram notas no Sonnet do dono
do $$
declare
  t record;
  nid uuid;
begin
  for t in
    select id, profile_id, name, template_type, workspace_data, color
      from public.custom_topics
     where notebook_item_id is null
       and profile_id is not null
       and template_type in ('goals', 'habits', 'tasks', 'roadmap', 'mindmap', 'diet')
  loop
    insert into public.notebook_items (profile_id, kind, template, title, data, color)
    values (
      t.profile_id, 'note', t.template_type,
      left(coalesce(nullif(btrim(t.name), ''), 'Tópico'), 200),
      coalesce(t.workspace_data, '{}'::jsonb),
      case when t.color ~ '^#[0-9a-fA-F]{6}$' then t.color else null end
    )
    returning id into nid;
    update public.custom_topics set notebook_item_id = nid where id = t.id;
  end loop;
end;
$$;
