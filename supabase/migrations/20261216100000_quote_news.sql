-- Comentar uma notícia (estilo repost): o post guarda uma cópia da notícia,
-- preenchida pelo banco (ninguém forja título/link) e que sobrevive à limpeza de 45 dias.
alter table public.posts add column if not exists quoted_news_id uuid;
alter table public.posts add column if not exists quoted_news jsonb;
create index if not exists posts_quoted_news_id_idx on public.posts (quoted_news_id) where quoted_news_id is not null;

create or replace function public.fill_quoted_news()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare n public.news_items;
begin
  if tg_op = 'UPDATE' then
    -- a notícia citada não muda depois de publicada
    new.quoted_news_id := old.quoted_news_id;
    new.quoted_news := old.quoted_news;
    return new;
  end if;
  new.quoted_news := null;
  if new.quoted_news_id is not null then
    select * into n from public.news_items where id = new.quoted_news_id;
    if not found then
      raise exception 'invalid_quoted_news' using errcode = '22023';
    end if;
    new.quoted_news := jsonb_build_object(
      'id', n.id, 'url', n.url, 'title', n.title, 'summary', left(n.summary, 280),
      'image_url', n.image_url, 'source_name', n.source_name, 'published_at', n.published_at
    );
  end if;
  return new;
end;
$$;
revoke all on function public.fill_quoted_news() from public, anon, authenticated;

drop trigger if exists posts_fill_quoted_news on public.posts;
create trigger posts_fill_quoted_news
  before insert or update of quoted_news_id, quoted_news on public.posts
  for each row execute function public.fill_quoted_news();
