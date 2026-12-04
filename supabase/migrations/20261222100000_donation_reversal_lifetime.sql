-- Estorno/contestação de doação: quem perde o Nível 5 que vinha das doações
-- perde também o Nitro vitalício ganho por ele. Vitalício dado à mão (fundador,
-- admin) não é tocado: só sai quando o nível ERA 5+ e caiu para menos de 5.

-- O vitalício continua "grudado" em qualquer outra atualização; só a função
-- abaixo consegue tirá-lo (marca a transação com insight.revoke_lifetime).
create or replace function public.grant_lifetime_nitro()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  if coalesce(new.contributor_level, 0) >= 5 then
    new.has_lifetime_nitro := true;
  elsif tg_op = 'UPDATE' and old.has_lifetime_nitro
        and coalesce(current_setting('insight.revoke_lifetime', true), '') <> 'on' then
    new.has_lifetime_nitro := true;
  end if;
  return new;
end;
$function$;

create or replace function public.revoke_level_lifetime_nitro(p_profile_id uuid, p_prev_level integer)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  cur public.profiles;
begin
  select * into cur from public.profiles where id = p_profile_id;
  if not found then return false; end if;
  if coalesce(p_prev_level, 0) < 5 or coalesce(cur.contributor_level, 0) >= 5
     or not cur.has_lifetime_nitro or cur.role = 'admin' then
    return false;
  end if;
  perform set_config('insight.revoke_lifetime', 'on', true);
  update public.profiles set has_lifetime_nitro = false where id = p_profile_id;
  perform set_config('insight.revoke_lifetime', '', true);
  return true;
end;
$function$;

revoke all on function public.revoke_level_lifetime_nitro(uuid, integer) from public, anon, authenticated;
grant execute on function public.revoke_level_lifetime_nitro(uuid, integer) to service_role;
