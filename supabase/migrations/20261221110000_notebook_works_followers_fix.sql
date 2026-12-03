-- A trava da obra zerava a contagem de seguidores: agora só o gatilho dos seguidores a altera.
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
