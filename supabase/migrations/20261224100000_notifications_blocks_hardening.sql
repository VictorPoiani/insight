-- S1: notificação criada pelo navegador só vale para uma ação de verdade de quem a cria
--     (uma resposta ou um repost/citação feitos agora), com limite por minuto.
-- S2: o bloqueio vale também para curtir, repostar, citar e para toda notificação
--     (menções, curtidas, seguir, respostas, reposts), não só para responder e seguir.

-- quem bloqueou (p_blocker) não quer nada vindo de p_actor
create or replace function public.blocked_between(p_blocker uuid, p_actor uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select p_blocker is not null and p_actor is not null and exists (
    select 1 from public.profile_blocks b
    where b.blocker_id = p_blocker and b.blocked_id = p_actor and b.kind = 'block'
  )
$$;
revoke all on function public.blocked_between(uuid, uuid) from public, anon;
grant execute on function public.blocked_between(uuid, uuid) to authenticated, service_role;

-- S2: nenhuma notificação (de trigger ou do navegador) chega a quem bloqueou o autor
create or replace function public.notifications_respect_blocks()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.type = 'system' or new.actor_id is null then
    return new;
  end if;
  if public.blocked_between(coalesce(new.recipient_id, new.user_id), new.actor_id) then
    return null;
  end if;
  return new;
end;
$$;
drop trigger if exists notifications_respect_blocks on public.notifications;
create trigger notifications_respect_blocks
  before insert on public.notifications
  for each row execute function public.notifications_respect_blocks();

-- S1: a notificação do navegador precisa corresponder a algo que a pessoa acabou de fazer
create or replace function public.can_client_notify(p_recipient uuid, p_type text, p_post uuid)
returns boolean
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  me uuid := public.current_profile_id();
begin
  if me is null or p_post is null or p_recipient is null then
    return false;
  end if;
  if public.blocked_between(p_recipient, me) then
    return false;
  end if;
  -- no máximo 30 por minuto, por pessoa
  if (select count(*) from public.notifications n
      where n.actor_id = me and n.created_at > now() - interval '1 minute') >= 30 then
    return false;
  end if;
  if p_type = 'reply' then
    return exists (
      select 1 from public.replies r
      where r.post_id = p_post and r.profile_id = me and r.created_at > now() - interval '10 minutes'
    );
  end if;
  if p_type = 'repost' then
    -- tirar e pôr o repost de novo não avisa a pessoa outra vez
    if exists (
      select 1 from public.notifications n
      where n.actor_id = me and n.recipient_id = p_recipient and n.type = 'repost'
        and n.post_id = p_post and n.created_at > now() - interval '10 minutes'
    ) then
      return false;
    end if;
    return exists (select 1 from public.post_reposts pr where pr.post_id = p_post and pr.profile_id = me)
      or exists (
        select 1 from public.posts q
        where q.quoted_post_id = p_post and (q.profile_id = me or q.author_id = me)
          and q.created_at > now() - interval '10 minutes'
      );
  end if;
  return false;
end;
$$;
revoke all on function public.can_client_notify(uuid, text, uuid) from public, anon;
grant execute on function public.can_client_notify(uuid, text, uuid) to authenticated;

drop policy if exists notifications_insert_as_actor on public.notifications;
create policy notifications_insert_as_actor on public.notifications
  for insert to authenticated
  with check (
    public.is_insight_admin()
    or (
      actor_id = public.current_profile_id()
      and recipient_id is not null
      and recipient_id <> actor_id
      and type = any (array['reply', 'repost'])
      and post_id is not null
      and public.can_view_post(post_id)
      and char_length(coalesce(message, '')) <= 300
      and char_length(coalesce(content_preview, '')) <= 300
      and (
        exists (select 1 from public.posts p
                where p.id = notifications.post_id
                  and (p.profile_id = notifications.recipient_id or p.author_id = notifications.recipient_id))
        or exists (select 1 from public.replies r
                   where r.post_id = notifications.post_id and r.profile_id = notifications.recipient_id)
      )
      and public.can_client_notify(recipient_id, type, post_id)
    )
  );

-- S2: curtir e repostar (inclusive pelas RPCs toggle_post_like/toggle_post_repost) respeitam o bloqueio
create or replace function public.guard_post_interaction()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  owner_a uuid;
  owner_p uuid;
begin
  if current_user in ('authenticated', 'anon') or auth.uid() is not null then
    if not public.can_view_post(new.post_id) then
      raise exception 'post_not_found' using errcode = '42501';
    end if;
    select p.author_id, p.profile_id into owner_a, owner_p from public.posts p where p.id = new.post_id;
    if public.blocked_between(owner_a, new.profile_id) or public.blocked_between(owner_p, new.profile_id) then
      raise exception 'blocked' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- S2: citar uma publicação de quem bloqueou o autor não é permitido
create or replace function public.check_quoted_post()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  owner_a uuid;
  owner_p uuid;
  me uuid := coalesce(new.author_id, new.profile_id);
begin
  if new.quoted_post_id is not null and (tg_op = 'INSERT' or new.quoted_post_id is distinct from old.quoted_post_id) then
    if new.quoted_post_id = new.id then
      raise exception 'invalid_quoted_post' using errcode = '22023';
    end if;
    select p.author_id, p.profile_id into owner_a, owner_p from public.posts p where p.id = new.quoted_post_id;
    if not found then
      raise exception 'invalid_quoted_post' using errcode = '22023';
    end if;
    if public.blocked_between(owner_a, me) or public.blocked_between(owner_p, me)
       or public.blocked_between(owner_a, new.profile_id) or public.blocked_between(owner_p, new.profile_id) then
      raise exception 'blocked' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
