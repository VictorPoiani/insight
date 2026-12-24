-- ============================================================================
-- Fase 3 do plano de integração Sonnet -> Insight (docs/INTEGRATION_PLAN.md)
-- Os escritos do modelo legado "Poemas & Livros" (custom_topics.workspace_data
-- .writings[], texto puro) passam a viver no Sonnet, como notas PRIVADAS.
--
--  * topic_writing_map: de-para (tópico, escrito) -> nota. Torna a migração
--    idempotente e deixa a aba antiga mostrar onde cada texto foi parar.
--  * Nada vira público e nenhum post é criado: publicar continua sendo decisão
--    do autor, pelo Sonnet.
--  * writings[] fica intacto no tópico (cópia de segurança até validar).
--  * Se o escrito já veio do Sonnet (notebookId) e o texto é o mesmo, reaproveita
--    a nota; se o texto divergiu, cria uma cópia (nunca sobrescreve).
-- ============================================================================

create table if not exists public.topic_writing_map (
  topic_id uuid not null references public.custom_topics(id) on delete cascade,
  writing_id text not null check (char_length(writing_id) between 1 and 120),
  item_id uuid references public.notebook_items(id) on delete set null,
  migrated_at timestamptz not null default now(),
  primary key (topic_id, writing_id)
);
create index if not exists topic_writing_map_item on public.topic_writing_map (item_id) where item_id is not null;

alter table public.topic_writing_map enable row level security;
drop policy if exists topic_writing_map_owner on public.topic_writing_map;
create policy topic_writing_map_owner on public.topic_writing_map for select
  using (exists (
    select 1 from public.custom_topics t
     where t.id = topic_id and (t.profile_id = public.current_profile_id() or public.is_insight_staff())
  ));
revoke all on public.topic_writing_map from anon;
grant select on public.topic_writing_map to authenticated;

create or replace function public.migrate_topic_writings()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r record;
  folder uuid;
  item uuid;
  n integer := 0;
  tpl text;
  body text;
begin
  for r in
    -- os escritos podem estar na coluna ou nos metadados do 1º bloco (fallback antigo);
    -- o mesmo id nos dois lugares conta uma vez (a coluna ganha)
    select distinct on (t.id, w ->> 'id')
           t.id as topic_id, t.profile_id, w ->> 'id' as writing_id, w ->> 'kind' as kind,
           coalesce(nullif(btrim(w ->> 'title'), ''), 'Sem título') as title,
           coalesce(w ->> 'body', '') as body, w ->> 'notebookId' as notebook_id, src
      from public.custom_topics t
      cross join lateral (
        select w, 1 as src from jsonb_array_elements(case when jsonb_typeof(t.workspace_data -> 'writings') = 'array' then t.workspace_data -> 'writings' else '[]'::jsonb end) w
        union all
        select w, 2 from jsonb_array_elements(case when jsonb_typeof(t.description_blocks -> 0 -> '_topicMeta' -> 'workspace_data' -> 'writings') = 'array' then t.description_blocks -> 0 -> '_topicMeta' -> 'workspace_data' -> 'writings' else '[]'::jsonb end) w
      ) x
     where t.template_type = 'writing'
       and t.profile_id is not null
       and coalesce(w ->> 'id', '') <> ''
     order by t.id, w ->> 'id', src
  loop
    continue when exists (select 1 from public.topic_writing_map m where m.topic_id = r.topic_id and m.writing_id = r.writing_id);
    body := r.body;
    item := null;

    -- veio do Sonnet e o texto não mudou: aponta para a nota original
    if r.notebook_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select i.id into item from public.notebook_items i
       where i.id = r.notebook_id::uuid and i.profile_id = r.profile_id and coalesce(i.content, '') = body;
    end if;

    if item is null then
      -- uma pasta por pessoa para os textos que vieram dos Tópicos
      select i.id into folder from public.notebook_items i
       where i.profile_id = r.profile_id and i.kind = 'folder' and i.title = 'Poemas & Livros (dos Tópicos)' and i.archived_at is null
       order by i.created_at limit 1;
      if folder is null then
        insert into public.notebook_items (profile_id, kind, template, title, icon)
        values (r.profile_id, 'folder', 'folder', 'Poemas & Livros (dos Tópicos)', 'feather')
        returning id into folder;
      end if;
      tpl := case r.kind when 'poem' then 'poem' else 'markdown' end;
      insert into public.notebook_items (profile_id, parent_id, kind, template, title, content, word_count)
      values (
        r.profile_id, folder, 'note', tpl, left(r.title, 200), body,
        coalesce(array_length(regexp_split_to_array(btrim(body), '\s+'), 1), 0) * (case when btrim(body) = '' then 0 else 1 end)
      )
      returning id into item;
    end if;

    insert into public.topic_writing_map (topic_id, writing_id, item_id) values (r.topic_id, r.writing_id, item);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.migrate_topic_writings() from public, anon, authenticated;

select public.migrate_topic_writings();
