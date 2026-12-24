-- ============================================================================
-- Fase 2 do plano de integração Sonnet -> Insight (docs/INTEGRATION_PLAN.md)
-- Cartão de obra no feed por referência e sempre em dia.
--
--  * notebook_part_excerpt(): prévia que respeita o tipo. Poema = estrofes
--    inteiras (até 2 estrofes ou 12 versos, nunca corta um verso), com a quebra
--    de cada verso. Prosa = parágrafos inteiros (~420 caracteres).
--  * notebook_work_card(): monta o bloco 'work_part' com posição ("3 de 12"),
--    total, situação da obra, tipo, prévia e minutos de leitura.
--  * notebook_sync_work_cards(): o cartão já publicado acompanha a obra (título,
--    capa, situação, total de partes, texto da parte) sem criar post novo.
--  * Capa deixa de ser obrigatória para ir ao feed (o cartão usa a cor da obra).
-- ============================================================================

-- ------------------------------------------------------------ prévia da parte
create or replace function public.notebook_part_excerpt(p_html text, p_poem boolean)
returns jsonb
language plpgsql
immutable
set search_path to 'public'
as $$
declare
  t text := coalesce(p_html, '');
  chunks text[];
  lines text[];
  c text;
  out_parts text[] := '{}';
  used_lines int := 0;
  used_chars int := 0;
  n int;
  taken int := 0;
  more int;
begin
  -- quebra de verso vira \n; fim de parágrafo/estrofe vira linha em branco
  t := regexp_replace(t, '<br\s*/?>\s*', E'\n', 'gi');
  t := regexp_replace(t, '</(p|h[1-6]|li|blockquote|div|pre)>', E'\n\n', 'gi');
  t := regexp_replace(t, '<[^>]+>', '', 'g');
  t := replace(replace(replace(replace(replace(replace(t, '&nbsp;', chr(160)), '&lt;', '<'), '&gt;', '>'), '&quot;', '"'), '&#39;', ''''), '&amp;', '&');
  -- espaço comum repetido some; o espaço não separável (recuo do verso) fica
  t := regexp_replace(t, '[ \t\r]+', ' ', 'g');
  t := regexp_replace(t, ' *\n *', E'\n', 'g');
  t := btrim(regexp_replace(t, '\n{3,}', E'\n\n', 'g'), E' \n');
  if t = '' then
    return jsonb_build_object('text', '', 'more', 0, 'poem', p_poem);
  end if;
  chunks := regexp_split_to_array(t, E'\n\n+');

  if p_poem then
    foreach c in array chunks loop
      lines := string_to_array(c, E'\n');
      n := coalesce(array_length(lines, 1), 0);
      if taken = 0 and n > 12 then
        -- primeira estrofe longa: só versos inteiros
        out_parts := array_append(out_parts, array_to_string(lines[1:12], E'\n'));
        taken := 1;
        exit;
      end if;
      exit when taken >= 2 or (taken > 0 and used_lines + n > 12);
      out_parts := array_append(out_parts, c);
      used_lines := used_lines + n;
      taken := taken + 1;
    end loop;
  else
    foreach c in array chunks loop
      exit when taken > 0 and used_chars + char_length(c) > 420;
      if taken = 0 and char_length(c) > 600 then
        out_parts := array_append(out_parts, regexp_replace(left(c, 420), '\s+\S*$', '') || '…');
        taken := 1;
        exit;
      end if;
      out_parts := array_append(out_parts, c);
      used_chars := used_chars + char_length(c);
      taken := taken + 1;
    end loop;
  end if;

  more := greatest(coalesce(array_length(chunks, 1), 0) - taken, 0);
  return jsonb_build_object('text', array_to_string(out_parts, E'\n\n'), 'more', more, 'poem', p_poem);
end;
$$;

-- ------------------------------------------------------------ cartão da parte
create or replace function public.notebook_work_card(p_part uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  r record;
  label text;
  poem boolean;
  ex jsonb;
  idx int;
  tot int;
begin
  select p.id, p.title, p.work_id, p.html, p.words, p.position, w.title as work_title, w.kind, w.status,
         w.cover_url, w.cover_color, w.genre
    into r
    from public.notebook_work_parts p
    join public.notebook_works w on w.id = p.work_id
   where p.id = p_part;
  if r.id is null then
    return null;
  end if;
  label := case r.kind when 'livro' then 'capítulo' when 'poesia' then 'poema' when 'contos' then 'conto'
                       when 'cronicas' then 'crônica' when 'artigos' then 'artigo' when 'roteiro' then 'cena' else 'parte' end;
  poem := r.kind = 'poesia' or position('class="pub-poem"' in coalesce(r.html, '')) > 0;
  ex := public.notebook_part_excerpt(r.html, poem);

  -- posição entre as partes que já saíram (agendadas não contam)
  select count(*) filter (where q.position < r.position or (q.position = r.position and q.id <= r.id)),
         count(*)
    into idx, tot
    from public.notebook_work_parts q
   where q.work_id = r.work_id and q.published_at is not null and q.published_at <= now();

  return jsonb_build_object(
    'id', 'obra-' || r.id,
    'type', 'work_part',
    'workId', r.work_id,
    'partId', r.id,
    'workTitle', r.work_title,
    'partTitle', r.title,
    'label', label,
    'kind', r.kind,
    'workStatus', r.status,
    'genre', coalesce(r.genre, ''),
    'cover', r.cover_url,
    'coverColor', r.cover_color,
    'excerpt', ex ->> 'text',
    'excerptPoem', poem,
    'excerptMore', (ex ->> 'more')::int,
    'words', coalesce(r.words, 0),
    'partIndex', greatest(idx, 1),
    'partTotal', greatest(tot, 1),
    'url', '/obra/' || r.work_id || '/' || r.id
  );
end;
$$;
revoke all on function public.notebook_work_card(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------ cartões já publicados em dia
create or replace function public.notebook_sync_work_cards(p_work uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r record;
  card jsonb;
  cur jsonb;
begin
  for r in
    select p.id, p.post_id from public.notebook_work_parts p
     where p.work_id = p_work and p.post_id is not null
  loop
    card := public.notebook_work_card(r.id);
    continue when card is null;
    select blocks -> 0 into cur from public.posts where id = r.post_id;
    continue when cur is null or cur ->> 'type' <> 'work_part';
    -- mantém o que é do post (visibilidade escondida, id do bloco)
    card := card || jsonb_strip_nulls(jsonb_build_object('postVisibility', cur -> 'postVisibility'));
    continue when card = cur;
    update public.posts
       set blocks = jsonb_set(blocks, '{0}', card),
           content = 'Novo ' || (card ->> 'label') || ' de ' || (card ->> 'workTitle') || ': ' || (card ->> 'partTitle')
     where id = r.post_id;
  end loop;
end;
$$;
revoke all on function public.notebook_sync_work_cards(uuid) from public, anon, authenticated;

create or replace function public.notebook_work_cards_after()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if tg_table_name = 'notebook_works' then
    perform public.notebook_sync_work_cards(new.id);
  elsif tg_op = 'DELETE' then
    perform public.notebook_sync_work_cards(old.work_id);
  else
    perform public.notebook_sync_work_cards(new.work_id);
  end if;
  return null;
end;
$$;
revoke all on function public.notebook_work_cards_after() from public, anon, authenticated;

drop trigger if exists notebook_works_cards on public.notebook_works;
create trigger notebook_works_cards
  after update of title, kind, status, genre, cover_url, cover_color on public.notebook_works
  for each row execute function public.notebook_work_cards_after();

drop trigger if exists notebook_work_parts_cards on public.notebook_work_parts;
create trigger notebook_work_parts_cards
  after update of title, html, words, position, published_at, released_at or delete on public.notebook_work_parts
  for each row execute function public.notebook_work_cards_after();

-- ------------------------------------------------------------ feed sem exigir capa
create or replace function public.notebook_works_feed_rule()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.to_feed and new.visibility <> 'public' then
    new.to_feed := false;
  end if;
  return new;
end;
$$;

-- ------------------------------------------------------------ liberação usa o cartão novo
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
  card jsonb;
  body text;
  h text;
  mod_on boolean := public.moderation_enabled();
begin
  for r in
    select p.id, p.title, p.work_id, p.released_at, w.profile_id, w.title as work_title, w.kind, w.to_feed, w.visibility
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

    if r.to_feed and r.visibility = 'public' then
      card := jsonb_build_array(public.notebook_work_card(r.id));
      body := 'Novo ' || label || ' de ' || r.work_title || ': ' || r.title;
      h := public.post_moderation_hash(body, card, null, array['obra']::text[]);
      begin
        insert into public.posts (author_id, profile_id, content, blocks, tags, visibility, moderation_status, moderation_hash, is_nsfw)
        values (r.profile_id, r.profile_id, body, card, array['obra']::text[], 'public',
                case when mod_on then 'pending' else 'approved' end, h, false)
        returning id into pid;
        if mod_on then
          perform public.moderation_enqueue('post', pid::text, r.profile_id, h);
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

-- ------------------------------------------------------------ "Continuar" no feed, numa consulta só
create or replace function public.my_reading_progress(p_works uuid[])
returns table (work_id uuid, part_id uuid, ratio real)
language sql
stable
security invoker
set search_path to 'public'
as $$
  select rp.work_id, rp.part_id, rp.ratio
    from public.notebook_reading_progress rp
   where rp.profile_id = public.current_profile_id()
     and rp.work_id = any(p_works[1:100])
$$;
revoke all on function public.my_reading_progress(uuid[]) from public, anon;
grant execute on function public.my_reading_progress(uuid[]) to authenticated;
