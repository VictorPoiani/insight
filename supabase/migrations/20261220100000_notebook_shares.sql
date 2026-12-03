-- Leitura beta: link privado de leitura de uma nota, capítulo ou livro do Notebook,
-- com comentários presos a trechos do texto.
--
--   notebook_shares          o link (token secreto) criado pelo autor
--   notebook_share_comments  comentários dos leitores (sem conta; entram pelo servidor)
--
-- Leitores não tocam nas tabelas: a página /notebook/ler/<token> e a API usam a
-- chave de serviço depois de conferir o token. O autor vê e resolve pelo próprio RLS.

create table if not exists public.notebook_shares (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.notebook_items(id) on delete cascade,
  token text not null unique check (char_length(token) between 20 and 64),
  allow_comments boolean not null default true,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists notebook_shares_item_idx on public.notebook_shares (item_id);
create index if not exists notebook_shares_profile_idx on public.notebook_shares (profile_id);

create table if not exists public.notebook_share_comments (
  id uuid primary key default gen_random_uuid(),
  share_id uuid not null references public.notebook_shares(id) on delete cascade,
  -- dono do texto (para o RLS)
  profile_id uuid not null references public.profiles(id) on delete cascade,
  -- capítulo ou nota comentada (num livro, cada capítulo)
  item_id uuid not null references public.notebook_items(id) on delete cascade,
  reader_name text not null check (char_length(reader_name) between 1 and 60),
  -- identificador aleatório do navegador do leitor (mostra a ele só os próprios comentários)
  reader_key text not null check (char_length(reader_key) between 8 and 64),
  quote text not null default '' check (char_length(quote) <= 600),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists notebook_share_comments_item_idx on public.notebook_share_comments (item_id, created_at desc);
create index if not exists notebook_share_comments_share_idx on public.notebook_share_comments (share_id, reader_key);
create index if not exists notebook_share_comments_open_idx on public.notebook_share_comments (profile_id) where resolved_at is null;

alter table public.notebook_shares enable row level security;
alter table public.notebook_share_comments enable row level security;

drop policy if exists notebook_shares_owner on public.notebook_shares;
create policy notebook_shares_owner on public.notebook_shares for all
  using (profile_id = public.current_profile_id())
  with check (
    profile_id = public.current_profile_id()
    and public.notebook_has_access()
    and exists (select 1 from public.notebook_items i where i.id = item_id and i.profile_id = public.current_profile_id())
  );

-- o autor lê, resolve e apaga; quem cria é o servidor (chave de serviço)
drop policy if exists notebook_share_comments_owner_select on public.notebook_share_comments;
drop policy if exists notebook_share_comments_owner_update on public.notebook_share_comments;
drop policy if exists notebook_share_comments_owner_delete on public.notebook_share_comments;
create policy notebook_share_comments_owner_select on public.notebook_share_comments for select
  using (profile_id = public.current_profile_id());
create policy notebook_share_comments_owner_update on public.notebook_share_comments for update
  using (profile_id = public.current_profile_id())
  with check (profile_id = public.current_profile_id());
create policy notebook_share_comments_owner_delete on public.notebook_share_comments for delete
  using (profile_id = public.current_profile_id());

revoke all on public.notebook_shares from anon;
revoke all on public.notebook_share_comments from anon;
grant select, insert, update, delete on public.notebook_shares to authenticated;
grant select, update, delete on public.notebook_share_comments to authenticated;
-- só resolver: o texto do leitor não muda
revoke update on public.notebook_share_comments from authenticated;
grant update (resolved_at) on public.notebook_share_comments to authenticated;
