-- Lista das tabelas do schema public para o backup semanal (só o servidor, com a chave de serviço).
create or replace function public.backup_table_list()
returns setof text language sql stable security definer set search_path = public as $$
  select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' order by 1
$$;
revoke all on function public.backup_table_list() from public, anon, authenticated;
grant execute on function public.backup_table_list() to service_role;
