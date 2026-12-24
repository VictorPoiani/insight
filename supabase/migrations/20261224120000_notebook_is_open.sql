-- o Sonnet está aberto para todos? (visitante sem conta vê "entre para usar" em vez de "em breve")
create or replace function public.notebook_is_open()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce((select is_public from public.notebook_settings where id = 1), false)
$$;
revoke all on function public.notebook_is_open() from public;
grant execute on function public.notebook_is_open() to anon, authenticated;
