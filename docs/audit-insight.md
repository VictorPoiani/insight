# Auditoria Insight — 2026-12-24

Análise estática feita por 3 subagentes, sem alterar código e sem consultar o banco de produção.
Formato: `arquivo:linha | problema | solução`.

## 1. Bugs (`insight-bug-hunter`, crítica)

1. `supabase/migrations/20261215100000_post_limits.sql:84` | O limite de 3/h e 10/dia pode ser burlado: o post é inserido como rascunho (`is_draft=true`) e depois vira público por UPDATE, porque o trigger só roda no INSERT (:113). | Rodar o trigger também em `BEFORE UPDATE OF is_draft`, contando a mudança de true para false.
2. `supabase/migrations/20261120020000_rls_hardening_all_tables.sql:89` | O INSERT confere só o `profile_id`, então dá para gravar o `author_id` de outra pessoa (o que afeta menções, moderação e as policies de editar e apagar). | Em `protect_post_columns`, forçar `new.author_id := new.profile_id`.
3. `supabase/migrations/20261207100000_post_reactions.sql:17` | As reações não passam por `guard_post_interaction`/`can_view_post`: quem tem o UUID reage a posts privados, rascunhos ou retidos pela moderação. | Trigger `BEFORE INSERT OR UPDATE` com `guard_post_interaction()`.
4. `src/lib/share/render.tsx:36` | SSRF em `/api/share`: o servidor busca uma URL que o usuário controla, segue redirects sem filtrar o IP e baixa o corpo inteiro antes de checar o limite de 4 MB. | Usar `safeFetch(url, 4MB)` de `lib/net/safeFetch.ts`.
5. `supabase/migrations/20261121000000_contributor_perks_nitro.sql:265` | `register_media_upload` limita só o tamanho de cada arquivo, sem cota total nem limite de frequência (`/api/upload/r2` também não tem rate limit), e uploads órfãos podem esgotar o R2. | Pôr na RPC uma cota de bytes e de quantidade por perfil (24h e total), com advisory lock, e uma limpeza de órfãos.
6. `supabase/migrations/20261120020000_rls_hardening_all_tables.sql:139` | O `created_at` enviado pelo cliente é aceito, e uma data futura deixa o post fixo no topo do feed. | Usar `now()` no INSERT e `old.created_at` no UPDATE.
7. `supabase/migrations/20261125150000_trust_safety_moderation.sql:237` | O hash de moderação não inclui `image_url` nem `tags`, então trocar a imagem de um post já aprovado não o devolve para análise. | Incluir os dois campos no hash.
8. `src/app/api/newsletter/route.tsx:826` (e `api/push/route.ts:200`) | A deduplicação confere e depois insere, então chamadas em paralelo enviam e-mail e push repetidos. | Índice único parcial em `account_email_log(email_hash, kind)` e só enviar se o INSERT der certo.

## 2. Tópicos legados (`insight-topics-legacy`, crítica)

1. `supabase/migrations/20261125150000_trust_safety_moderation.sql:468` | A RLS `custom_topics_select_visible` ignora `visibility`, então um tópico privado aprovado pode ser lido via API (hoje só o cliente esconde, em `TopicTabsManager.tsx:435`). **MIGRAR, e corrigir antes de tudo.** | Exigir `visibility <> 'private'` no ramo público.
2. `supabase/migrations/20261224110000_works_visibility_topics_sonnet.sql:215` | Já existe a ponte nota→tópico (`notebook_item_id` :187 e backfill :248), mas o gatilho SECURITY DEFINER pula a moderação. **APROVEITAR.** | Chamar `moderation_enqueue` no sync e manter a coluna e o gatilho.
3. `supabase/migrations/20261218110000_notebook_access_codes.sql:41` | O acesso ao Sonnet é restrito (admin, `is_public` ou código): quem não tem acesso perde a edição do tópico ligado. **BLOQUEIA a migração.** | Abrir o Sonnet ou dar acesso aos donos de tópicos antes de migrar.
4. `src/components/feed/WritingDesk.tsx:46` (+ `TopicTabsManager.tsx:515`, `TopicWorkspaceView.tsx:2618`, `types/database.ts:213`) | Modelo `writing`: a escrita longa legada fica em `workspace_data.writings[]` e não entrou no backfill. **REMOVER/REESCREVER.** | Fazer um backfill idempotente para `notebook_items`/`notebook_works`, preservando `\n` e a privacidade, e só então retirar o modelo.
5. `src/components/notebook/publish/WorkPublisher.tsx:103` (+ `api/notebook/works`, `app/obra/[id]/[partId]`, `app/leituras`, `WorkPartCard`) | Publicação e leitura de Obras. **APROVEITAR** como destino único do conteúdo longo. | Nada que era privado vira público automaticamente.
6. `src/components/feed/TopicTabsManager.tsx:303` (1918 linhas) + `TopicWorkspaceView.tsx` (2960 linhas, usado também no Notebook) | Abas e workspaces de planejamento (metas, hábitos etc.), que não são escrita longa. **MIGRAR.** | Levar `buildInitialWorkspaceData` e os tipos para `lib/` e remover só a edição inline e os fallbacks legados (:669-690).
7. `src/components/feed/PostComposer.tsx:823` (+ `app/u/[username]/page.tsx:329`) | Tópico usado como categoria de post curto (`posts.tags` / `custom_topics.tag`). **APROVEITAR.** | Nunca dropar `custom_topics` (o CREATE TABLE base não está nas migrations).
8. `src/lib/moderation/extract.ts:95`, `api/moderation/*`, `about`, `tutorial` | Moderação e textos institucionais. **APROVEITAR/MIGRAR.** | Atualizar só os textos de "Poemas & Livros"; `news_topic_follows` e o `topic` do webhook do Mercado Pago **não** são Tópicos.

**VEREDITO:** não remover Tópicos como um todo. A ordem é: corrigir o vazamento de privados, garantir o acesso ao Sonnet, fazer o backfill do modelo `writing` e só então reescrever a escrita longa sobre Sonnet/Obras. Abas, tags e workspaces de planejamento ficam.

## 3. UX e performance (`insight-ux-perf`, alta)

1. `src/components/works/works.css:126` + `PostCard.tsx:1229,1442` | Os versos perdem recuos e espaços (`.pub-poem p` usa `white-space: normal` e o texto simples usa `pre-line`). | Usar `white-space: pre-wrap` e criar uma classe/tipo "poema" para os blocos ricos.
2. `src/components/layout/AppShell.tsx:166` + `PostCard.tsx:1414,1442` + `globals.css:14,84` | O texto não tem largura de medida, não há hifenização, e o contraste de `--muted` fica em ~4.1:1 no dark e ~3.5:1 no OLED. | Usar `max-w-[68ch] hyphens-auto` na prosa (sem hifenizar poesia) e clarear `--muted`.
3. `src/components/feed/PostCard.tsx:18,51,52` | `PostComposer` (4480 linhas), `MindMapViewer` e `SharePostModal` são importados estaticamente, o que anula o `dynamic()` e pesa no feed. | Carregar os três com `next/dynamic`.
4. `src/app/page.tsx:222-289` | O primeiro carregamento busca sessão, perfil, follows, posts e autores em sequência, com `select('*')` (que traz o `blocks` inteiro). | Buscar em paralelo, embutir o autor no select e pedir só as colunas usadas.
5. `src/app/page.tsx:419-421` + `src/app/post/[id]/page.tsx:146` | Qualquer evento de auth (`SIGNED_IN` ao voltar à aba, renovação de token) recarrega tudo e perde a paginação e a rolagem. | Recarregar só quando o id do usuário mudar.
6. `src/app/page.tsx:273-310` + `20261211100000_scale_launch.sql:16` | Falta um índice em `posts.created_at`, e o cursor sem desempate pode pular posts com o mesmo horário. | Índice `posts(created_at desc, id desc)` e cursor composto.
7. `src/components/feed/PostCard.tsx:1719-1754` | O "Ler mais" corta em 560px (pode partir um verso), renderiza o conteúdo inteiro mesmo recolhido, e "Recolher" não volta ao início do post. | Mostrar a prévia por estrofes ou parágrafos, mandar para a página de leitura e usar `scrollIntoView` ao recolher.
8. `src/components/feed/PostCard.tsx:876,912,1281,1449` | `<img>` sem dimensões causa saltos de layout (CLS), e a imagem legada é cortada por `object-cover`. | Salvar as dimensões no upload e usar `aspect-ratio` com `decoding="async"`.
