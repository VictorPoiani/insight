-- ============================================================================
-- Fase 2: push de parte nova para quem segue a obra + deduplicação sem corrida.
--
--  * notebook_work_parts.push_sent_at: cada parte avisa uma vez só.
--  * notebook_claim_part_pushes(): reserva (atomicamente) as partes que saíram
--    e ainda não avisaram, com a lista de quem deve receber (mesma regra do sino:
--    segue a obra e, se a obra for só para seguidores, segue o autor).
--  * account_email_log: índice único para 'post'/'push-post'. O envio só segue
--    se o INSERT der certo (antes era conferir-e-depois-inserir, com corrida).
-- ============================================================================

alter table public.notebook_work_parts add column if not exists push_sent_at timestamptz;
create index if not exists notebook_work_parts_push_due on public.notebook_work_parts (released_at)
  where push_sent_at is null and released_at is not null;
-- o que já saiu antes desta migration não dispara aviso atrasado
update public.notebook_work_parts set push_sent_at = coalesce(released_at, now())
 where push_sent_at is null and released_at is not null;

create or replace function public.notebook_claim_part_pushes(p_limit integer default 50)
returns table (
  part_id uuid,
  work_id uuid,
  part_title text,
  work_title text,
  kind text,
  cover_url text,
  author_id uuid,
  recipients uuid[]
)
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  return query
  with due as (
    update public.notebook_work_parts p
       set push_sent_at = now()
     where p.id in (
       select q.id from public.notebook_work_parts q
        where q.push_sent_at is null and q.released_at is not null
          and q.released_at > now() - interval '2 days'
        order by q.released_at
        limit greatest(1, least(coalesce(p_limit, 50), 200))
        for update skip locked
     )
    returning p.id, p.work_id, p.title
  )
  select d.id, w.id, d.title, w.title, w.kind, w.cover_url, w.profile_id,
         coalesce((
           select array_agg(f.profile_id)
             from public.notebook_work_follows f
            where f.work_id = w.id and f.profile_id <> w.profile_id
              and (w.visibility <> 'followers' or exists (
                select 1 from public.follows fo where fo.follower_id = f.profile_id and fo.following_id = w.profile_id
              ))
         ), '{}')
    from due d
    join public.notebook_works w on w.id = d.work_id
   where w.is_public;
end;
$$;
revoke all on function public.notebook_claim_part_pushes(integer) from public, anon, authenticated;
grant execute on function public.notebook_claim_part_pushes(integer) to service_role;

create unique index if not exists account_email_log_once
  on public.account_email_log (email_hash, kind)
  where kind in ('post', 'push-post');
