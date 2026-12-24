-- ============================================================================
-- Insight Nitro — conjuntos, sazonais, conquistas, banner, rotação, reações
-- animadas e vitrine (abertura e banner vistos).
--
-- Regras iguais às de src/lib/nitro/access.ts e src/lib/nitro/features.ts:
--  * Sazonais: só se equipam dentro da janela (fuso de Brasília); quem já usa
--    o item continua usando depois que a janela fecha.
--  * Conquistas: itens que não se compram — vale a meta cumprida, com ou sem Nitro.
--  * cosmetics ganha banner, favorites (por espaço, até 7) e rotate.
--  * Reações animadas (emoji + ✨) só para quem tem Nitro.
--  * nitro_item_views: quantas pessoas viram o perfil com a abertura e o banner
--    atuais (uma por pessoa por dia, sem contar o próprio dono).
-- ============================================================================

-- ---------- sazonais ----------
create or replace function public.nitro_season_ok(p_item text)
returns boolean
language sql stable set search_path = public
as $$
  with w as (
    select case
      when p_item in ('frame-xmas-wreath', 'frame-santa-hat', 'intro-gift-unwrap', 'tag-honorary-santa', 'banner-neve') then array['12-01', '01-06']
      when p_item in ('frame-reveillon', 'intro-reveillon', 'banner-reveillon') then array['12-26', '01-10']
      when p_item in ('frame-carnaval', 'intro-carnaval') then array['02-01', '03-10']
      when p_item in ('frame-arraia', 'intro-arraia', 'banner-saojoao') then array['06-01', '07-31']
      when p_item in ('frame-halloween', 'intro-halloween', 'banner-halloween') then array['10-15', '11-05']
      when p_item in ('frame-cupido') then array['06-01', '06-20']
    end as win,
    to_char(now() at time zone 'America/Sao_Paulo', 'MM-DD') as md
  )
  select case
    when win is null then true
    when win[1] <= win[2] then md between win[1] and win[2]
    else md >= win[1] or md <= win[2]
  end
  from w
$$;

-- ---------- conquistas ----------
create or replace function public.nitro_achievement_key(p_item text)
returns text
language sql immutable set search_path = public
as $$
  select case p_item
    when 'tag-centenario' then 'posts-100'
    when 'tag-coracao-cheio' then 'likes-500'
    when 'tag-voz-da-galera' then 'followers-100'
    when 'tag-veterano' then 'veteran-1y'
    when 'frame-louros-veterano' then 'veteran-1y'
    when 'banner-constelacao' then 'followers-100'
    when 'banner-arquivo' then 'posts-100'
    else null
  end
$$;

create or replace function public.nitro_achievement_ok(p public.profiles, p_key text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select case p_key
    when 'posts-100' then (
      select count(*) >= 100 from public.posts po
      where coalesce(po.profile_id, po.author_id) = p.id and coalesce(po.is_draft, false) = false
    )
    when 'likes-500' then (
      select coalesce(sum(po.likes_count), 0) >= 500 from public.posts po
      where coalesce(po.profile_id, po.author_id) = p.id
    )
    when 'followers-100' then (select count(*) >= 100 from public.follows f where f.following_id = p.id)
    when 'veteran-1y' then p.created_at <= now() - interval '1 year'
    else false
  end
$$;

create or replace function public.my_achievements()
returns text[]
language plpgsql stable security definer set search_path = public
as $$
declare
  me public.profiles;
  got text[] := '{}';
  k text;
begin
  select * into me from public.profiles where user_id = auth.uid() or id = auth.uid() limit 1;
  if me.id is null then return got; end if;
  foreach k in array array['posts-100', 'likes-500', 'followers-100', 'veteran-1y'] loop
    if public.nitro_achievement_ok(me, k) then got := got || k; end if;
  end loop;
  return got;
end;
$$;
revoke execute on function public.my_achievements() from public, anon;
grant execute on function public.my_achievements() to authenticated;

-- ---------- quem pode usar cada item ----------
create or replace function public.nitro_can_use_item(p public.profiles, p_item text)
returns boolean
language sql stable set search_path = public
as $$
  select case
    when p.id is null or p_item is null then false
    when p.role = 'admin' then true
    when public.nitro_level_item_min(p_item) is not null
      then coalesce(p.contributor_level, 0) >= public.nitro_level_item_min(p_item)
    when public.nitro_achievement_key(p_item) is not null
      then public.nitro_achievement_ok(p, public.nitro_achievement_key(p_item))
    when p_item in ('tag-nitro-founder') then false -- itens de evento
    else public.has_nitro_access(p)
  end
$$;

-- ---------- salvar cosméticos ----------
create or replace function public.set_my_cosmetics(p_cosmetics jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  me public.profiles;
  snap jsonb;
  favs jsonb := '{}'::jsonb;
  k text;
  item text;
  n integer;
begin
  select * into me from public.profiles where user_id = auth.uid() or id = auth.uid() limit 1;
  if me.id is null then raise exception 'not_authenticated'; end if;
  if p_cosmetics is null or jsonb_typeof(p_cosmetics) <> 'object' then raise exception 'invalid_payload'; end if;

  foreach k in array array['title', 'tag', 'frame', 'intro', 'font', 'theme', 'banner'] loop
    if p_cosmetics ? k and jsonb_typeof(p_cosmetics -> k) not in ('string', 'null') then
      raise exception 'invalid_field %', k;
    end if;
    if jsonb_typeof(p_cosmetics -> k) = 'string' then
      item := p_cosmetics ->> k;
      if item !~ '^[a-z0-9-]{1,64}$' then raise exception 'invalid_item %', k; end if;
      -- patente pelo nível, conquista pela meta, resto pelo Nitro
      if not public.nitro_can_use_item(me, item) then
        raise exception 'item_locked %', item using errcode = '42501';
      end if;
      -- sazonal fora da janela: só se já estava equipado
      if not public.nitro_season_ok(item) and item is distinct from (me.cosmetics ->> k) and me.role is distinct from 'admin' then
        raise exception 'item_out_of_season %', item using errcode = '42501';
      end if;
    end if;
  end loop;

  foreach k in array array['frameEnabled', 'frameAnimated', 'introEnabled', 'levelAnimation', 'rainbow', 'rotate'] loop
    if p_cosmetics ? k and jsonb_typeof(p_cosmetics -> k) <> 'boolean' then
      raise exception 'invalid_field %', k;
    end if;
  end loop;

  -- favoritos da rotação: { espaço: [ids] }, até 7 por espaço, só itens liberados
  if p_cosmetics ? 'favorites' and jsonb_typeof(p_cosmetics -> 'favorites') = 'object' then
    foreach k in array array['title', 'tag', 'frame', 'intro', 'font', 'theme', 'banner'] loop
      if jsonb_typeof(p_cosmetics -> 'favorites' -> k) = 'array' then
        n := jsonb_array_length(p_cosmetics -> 'favorites' -> k);
        if n > 7 then raise exception 'too_many_favorites %', k; end if;
        for item in select jsonb_array_elements_text(p_cosmetics -> 'favorites' -> k) loop
          if item !~ '^[a-z0-9-]{1,64}$' or not public.nitro_can_use_item(me, item) then
            raise exception 'item_locked %', item using errcode = '42501';
          end if;
        end loop;
        if n > 0 then favs := favs || jsonb_build_object(k, p_cosmetics -> 'favorites' -> k); end if;
      end if;
    end loop;
  elsif p_cosmetics ? 'favorites' and jsonb_typeof(p_cosmetics -> 'favorites') <> 'null' then
    raise exception 'invalid_field favorites';
  end if;

  snap := jsonb_build_object(
    'v', 1,
    'title', p_cosmetics -> 'title',
    'tag', p_cosmetics -> 'tag',
    'frame', p_cosmetics -> 'frame',
    'intro', p_cosmetics -> 'intro',
    'font', p_cosmetics -> 'font',
    'theme', p_cosmetics -> 'theme',
    'banner', p_cosmetics -> 'banner',
    'favorites', case when favs = '{}'::jsonb then null else favs end,
    'rotate', coalesce((p_cosmetics ->> 'rotate')::boolean, false),
    'frameEnabled', coalesce((p_cosmetics ->> 'frameEnabled')::boolean, true),
    'frameAnimated', coalesce((p_cosmetics ->> 'frameAnimated')::boolean, true),
    'introEnabled', coalesce((p_cosmetics ->> 'introEnabled')::boolean, true),
    'levelAnimation', coalesce((p_cosmetics ->> 'levelAnimation')::boolean, true),
    'rainbow', coalesce((p_cosmetics ->> 'rainbow')::boolean, true),
    'updatedAt', now()
  );
  snap := jsonb_strip_nulls(snap);

  perform set_config('insight.cosmetics_writer', 'on', true);
  update public.profiles set cosmetics = snap where id = me.id;
  perform set_config('insight.cosmetics_writer', 'off', true);
  return snap;
end;
$$;

revoke execute on function public.set_my_cosmetics(jsonb) from public, anon;
grant execute on function public.set_my_cosmetics(jsonb) to authenticated;

-- ---------- reações animadas: só com Nitro ----------
create or replace function public.post_reactions_nitro_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  p public.profiles;
begin
  if new.reaction like '%✨' and char_length(new.reaction) > 1 then
    if new.reaction not in ('🔥✨', '💖✨', '🚀✨', '🌈✨', '👑✨', '📖✨') then
      raise exception 'invalid_reaction' using errcode = '22023';
    end if;
    select * into p from public.profiles where id = new.profile_id;
    if not (p.role = 'admin' or public.has_nitro_access(p)) then
      raise exception 'nitro_reaction_locked' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists post_reactions_nitro_guard on public.post_reactions;
create trigger post_reactions_nitro_guard
  before insert or update of reaction on public.post_reactions
  for each row execute function public.post_reactions_nitro_guard();

-- ---------- vitrine: quantas pessoas viram a abertura e o banner ----------
create table if not exists public.nitro_item_views (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null,
  views bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (profile_id, item_id)
);
alter table public.nitro_item_views enable row level security;
drop policy if exists nitro_item_views_select on public.nitro_item_views;
create policy nitro_item_views_select on public.nitro_item_views for select using (true);
revoke all on public.nitro_item_views from anon, authenticated;
grant select on public.nitro_item_views to anon, authenticated;

create table if not exists public.nitro_view_marks (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  primary key (profile_id, viewer_id, day)
);
alter table public.nitro_view_marks enable row level security;
revoke all on public.nitro_view_marks from anon, authenticated;

-- chamado quando um visitante logado abre um perfil com abertura ou banner;
-- conta uma vez por pessoa por dia, para cada item equipado
create or replace function public.nitro_record_profile_view(p_profile uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := public.current_profile_id();
  c jsonb;
  item text;
  fresh integer;
begin
  if me is null or p_profile is null or me = p_profile then return; end if;
  select cosmetics into c from public.profiles where id = p_profile;
  if c is null or (c ->> 'intro' is null and c ->> 'banner' is null) then return; end if;
  insert into public.nitro_view_marks (profile_id, viewer_id, day)
  values (p_profile, me, (now() at time zone 'America/Sao_Paulo')::date)
  on conflict do nothing;
  get diagnostics fresh = row_count;
  if fresh = 0 then return; end if;
  -- faxina ocasional das marcas antigas
  if random() < 0.01 then
    delete from public.nitro_view_marks where day < (now() at time zone 'America/Sao_Paulo')::date - 2;
  end if;
  foreach item in array array[c ->> 'intro', c ->> 'banner'] loop
    continue when item is null;
    insert into public.nitro_item_views (profile_id, item_id, views)
    values (p_profile, item, 1)
    on conflict (profile_id, item_id) do update
      set views = public.nitro_item_views.views + 1, updated_at = now();
  end loop;
end;
$$;
revoke execute on function public.nitro_record_profile_view(uuid) from public, anon;
grant execute on function public.nitro_record_profile_view(uuid) to authenticated;
