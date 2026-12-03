-- Endurecimento: funções de gatilho não são chamáveis pela API e
-- birthday_from_signup ganha search_path fixo (aviso do Security Advisor).
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

alter function public.birthday_from_signup(jsonb) set search_path = public;
