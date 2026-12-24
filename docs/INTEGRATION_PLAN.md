# Plano de integração Sonnet → Insight

> Status: **Fases 1, 2 e 3 entregues e aplicadas no banco** · 2026-12-24 (itens V2 pendentes)
> Migrations: `20261224140000_phase1_security_integrity`, `20261224150000_phase2_work_cards`, `20261224160000_phase2_work_push`, `20261224170000_phase3_writing_backfill`.
> Fontes: `docs/audit-insight.md`, `docs/audit-sonnet.md` e 3 subagentes (arquitetura, UX, recursos inteligentes).
> Análise estática. O banco de produção não foi consultado: contagens e índices reais precisam ser conferidos antes da Fase 1.

---

## 1. Top 5 bugs críticos (corrigir antes de integrar)

| # | Onde | Problema | Correção |
|---|------|----------|----------|
| 1 | `supabase/migrations/20261125150000_trust_safety_moderation.sql:468` | A RLS `custom_topics_select_visible` ignora `visibility`: um tópico privado aprovado pode ser lido pela API. | Exigir `visibility <> 'private'` no ramo público (o dono e a staff continuam vendo). |
| 2 | `src/app/api/notebook/publish/route.ts:64` | O `prepare` sobrescreve a publicação que já está no ar, então um rascunho aparece em `/n/[id]` mesmo que o autor cancele. | Nova tabela `notebook_publication_drafts` (RLS só do dono) e promoção atômica no `/confirm`, via RPC. |
| 3 | `api/notebook/publish/confirm/route.ts:15`, `api/notebook/works/route.ts:72,115` | Não existe despublicar: nota apagada ou na lixeira continua pública, e obra apagada, despublicada ou restrita deixa o post visível no feed. | Ação "Despublicar" e triggers de cascata no banco (`is_public=false`, post ocultado, não apagado). |
| 4 | `supabase/migrations/20261215100000_post_limits.sql:84` + `20261224110000_works_visibility_topics_sonnet.sql:131-178` | O limite de 3/h e 10/dia é burlado (post criado como rascunho e depois mudado por UPDATE), e `notebook_release_parts` engole o erro `post_rate_*`, então o card some sem aviso. | Trigger também em `UPDATE OF is_draft`; guardar `card_pending` e tentar de novo (ou agrupar em "N capítulos novos"). |
| 5 | `supabase/migrations/20261203100000_notebook_foundation.sql:125` + `lib/notebook/canvasMedia.ts:79,110` | O purge apaga do R2 um anexo que ainda é usado em outra nota, capa ou obra (o reuso por sha256 ignora `deleted_at`), com perda de mídia publicada. | Checar se o anexo ainda é usado antes de marcar e limpar `deleted_at` quando ele for reusado. |

**Logo em seguida, ainda na Fase 1:** forçar `author_id = profile_id` no INSERT de posts, ligar o `guard_post_interaction` nas reações, mandar para a fila de moderação os posts criados por SQL (hoje entram como `approved`), SSRF em `/api/share` e cota total de upload no R2.

---

## 2. Veredito sobre Tópicos

**Não remover Tópicos como um todo. Reescrever só a escrita longa, que passa a ser feita no Sonnet/Obras.**

| Ação | Arquivos e tabelas |
|------|--------------------|
| **REMOVER/REESCREVER** | Modelo `writing`: `src/components/feed/WritingDesk.tsx`, `TopicTabsManager.tsx:515`, `TopicWorkspaceView.tsx:2618`, `types/database.ts:213`. Os dados (`custom_topics.workspace_data.writings[]`, inclusive `_topicMeta.workspace_data`) passam por backfill antes. |
| **MIGRAR** | RLS `custom_topics_select_visible` (bug 1). `TopicTabsManager.tsx` (1918 linhas) e `TopicWorkspaceView.tsx` (2960): levar `buildInitialWorkspaceData` e os tipos para `lib/` (já são usados por `lib/notebook/templates.ts` e `NotebookApp.tsx:64`) e remover a edição inline e os fallbacks (:669-690, `DEFAULT_FOUNDER_PROFILE_ID`). Textos "Poemas & Livros" em `about`/`tutorial`. |
| **APROVEITAR** | Tabela `custom_topics` (**nunca dropar**: o CREATE TABLE base não está nas migrations), `posts.tags`, cotas e tag única (`20261122030000`, `20261122040000`), workspaces de planejamento, ponte `notebook_item_id` + gatilho (`20261224110000`, com `moderation_enqueue` a adicionar), moderação (`lib/moderation/extract.ts`, `api/moderation/*`), Obras (`WorkPublisher`, `api/notebook/works`, `/obra`, `/leituras`, `WorkPartCard`). |
| **Não são Tópicos (não mexer)** | `news_topic_follows`, `lib/news/topics.ts` e o `topic` do webhook do Mercado Pago. |

**Pré-requisito que bloqueia a migração:** o Sonnet é restrito (`20261218110000_notebook_access_codes.sql:41`). Antes de mover os escritos, é preciso liberar o acesso aos donos de tópicos com `writing`.

**Links antigos:** não há rota por tópico nem por escrito (só `?q`/`?tag` em `/u/[username]`), então não há 301 a criar. A aba antiga vira uma lista somente leitura que leva a `/n` ou `/obra` quando o texto estiver publicado.

---

## 3. Arquitetura e UX final

### 3.1 Arquitetura (fonte única)

1. **O autor edita só `notebook_items`.** O que é público fica só no snapshot: `notebook_publications` (nota avulsa) ou `notebook_work_parts` (parte de obra). O `posts` **não guarda cópia do html**, só uma referência: bloco `work_part {workId, partId}` ou um novo bloco `publication {publicationId}`, no lugar do `<a href="/n/…">` de `NotebookApp.tsx:942`. Excerpt e capa ficam como cache derivado do feed. A mídia fica num único lugar no R2, sem duplicar.
2. **Rascunho e publicado são separados:** o rascunho vai para `notebook_publication_drafts` e é promovido no `/confirm`. Republicar **reutiliza o `post_id`** (não cria post novo). O editor mostra "mudanças não publicadas" (`source_updated_at` / `partState()`).
3. **Sincronização:** um trigger em parts/works atualiza o bloco do post ligado (título, excerpt, capa), porque hoje `notebook_release_parts` só cria o post e o deixa desatualizado depois.
4. **Despublicar em cascata no banco:** triggers `BEFORE DELETE/UPDATE` despublicam ou ocultam (sem apagar, para preservar comentários). Índices em `post_id`/`item_id` de `notebook_publications` e `notebook_work_parts`.
5. **RLS:** anônimos leem só `is_public` em publications; obras só para quem está logado (`notebook_work_readable`). Toda publicação entra na fila de moderação (html e capa). Se o cliente gravar um bloco `work_part` à mão, a referência é validada.
6. **Rotas:** ficam `/n/[id]`, `/n/[id]/v/[entryId]` e `/obra/[id]/[partId]`. Na V2 entram slugs opcionais `/<slug>--<uuid>`, resolvidos pelo UUID e com `permanentRedirect` (308) para o slug atual. Canonical em `generateMetadata` (hoje ausente) e `/n` público no `sitemap.ts`.
7. **Cache Next.js:** `/n` passa a usar o client anônimo sem cookies, com `revalidate = 300` (60 s se o TTL for crítico) e tag `pub:{id}`, revalidados no confirm e no despublicar. `/obra` fica `force-dynamic` (depende de login); se pesar, usar `unstable_cache` do html da parte (tag `part:{id}`) depois de checar a permissão.
8. **Migração de `writing`:** script idempotente `writings[]` → `notebook_items`, com tabela de mapa `(topic_id, writing_id, item_id)` unique. Reusa `notebookId` se a nota for do mesmo dono e cria cópia se o texto divergir. Preserva `\n`, mantém tudo **privado** e não cria post automático. `writings[]` fica como backup até a validação.

### 3.2 UX do fluxo de publicação

1. **Entrada única:** botão "Publicar no Insight" no rodapé do `WriterMode` (:731-741), na barra do `NotebookApp` (:1801) e no `BookDashboard` (:363). Abre uma folha (bottom-sheet no celular, modal no desktop). Parte de livro → `openWorkPublisher`; nota → nota pública. Quando o texto já está publicado, o botão vira **"Atualizar no Insight"**.
2. **Dois passos e um botão final:** (a) prévia real com abas **"No feed"** (o próprio card) e **"Leitura"** (`PublicationView` + `buildPart`, depois de `flushAll`); (b) **Publicar agora | Agendar**, com visibilidade e "mostrar no feed". A obra herda título, capa e gênero do livro. Fechar com alterações pede confirmação.
3. **Cota visível:** "1/3 nesta hora · 4/10 hoje" (`PostQuotaNotice`), avisando que só o card conta.
4. **Agendar:** reusar `ScheduleDialog`, com fuso visível, atalhos (hoje 18h, amanhã, +7d) e aviso quando a agenda passar da cota.
5. **Cards por tipo:**
   - **Capítulo:** capa, "Cap. 3 de 12 · Em andamento", barra de progresso do leitor ("Continuar 40%"), "Ler · 8 min". O bloco ganha `kind`, `index`, `total` e `status`.
   - **Poema:** estrofes inteiras (até 2 estrofes ou 12 versos, sem cortar verso), `white-space: pre-wrap`, recuo pendente, sem hífen e sem `line-clamp`, com "continua · mais N estrofes". O excerpt passa a preservar `\n` (hoje `\s+ → ' '`, SQL :147).
   - **Conto:** serifado, capa opcional (fallback de cor), 2 parágrafos inteiros e "Ler · N min".
   - **Nota pública:** card compacto sem capa (título, 3 linhas, selo "Nota pública") com bloco `note_card` → `/n/[id]`, em vez de despejar o texto no `PostCard`.
6. **Página de leitura:** `WorkReader` + `PublicationView`, `.pub-body { max-width: 68ch }`, 1.125rem/1.78 (1.0625rem/1.7 até 520px), `hyphens:auto` só na prosa e `.pub-poem p { white-space: pre-wrap }`. O mesmo vale para `/n/[id]`.
7. **Leitura no celular:** barra inferior (anterior · índice · Aa · próximo), alvos de 44px, safe-area, barras que somem ao rolar, "3/12" sempre visível, "Aa" (tamanho e fundo dark/sépia/OLED), prefetch do próximo capítulo e setas no teclado.
8. **Depois de publicar:** toast "Ver leitura · Ver post · Copiar link"; o estado **No ar / Mudanças não publicadas / Agendado** aparece no rodapé e o capítulo é marcado como `publicado`. A folha avisa que `/obra` exige login, enquanto `/n` é público.

### 3.3 Recursos inteligentes

| Fase | Recurso | Base no código | Custo |
|------|---------|----------------|-------|
| MVP | Tipo de texto por heurística (linhas curtas e estrofes = poema; pai `book` = capítulo; <300 palavras = nota), com confirmação do autor | `notebook_items.template`, `guessKind()` em `lib/notebook/works.ts` | ~0,5 dia |
| MVP | Gancho do card sem LLM: 1º parágrafo ou estrofe, com gancho editável opcional | `excerpt` em `notebook_release_parts`, `works.synopsis` | 0,5–1 dia |
| MVP | Tempo de leitura em todas as superfícies (em poema, contar versos) | `readingMinutes()`, coluna `words` | horas |
| MVP | "Continuar (40%)" no card, com consulta em lote por página | `notebook_reading_progress`, `ReadingStart`, `WorkReader` | ~0,5 dia |
| MVP | Progresso da série (cap. N de M, anterior/próximo, status) | `position`, `works.status` | ~0,5 dia |
| MVP | Web Push de novo capítulo para seguidores da obra (o sino já existe), com dedupe | `notebook_work_follows`, notificação `work_part`, `api/push` | 1–2 dias |
| V2 | Backlinks públicos resolvidos por id na publicação (sem vazar alvos privados), tabela `public_links` | `[[ ]]` em `RightPanel.tsx:55` | 3–4 dias |
| V2 | Preferências por obra (sino/push/nenhum) e aviso agrupado | `20261123030000_notification_prefs…`, `api/newsletter` | médio |
| V2 | Gancho por LLM (a pedido, salvo uma vez) e estatísticas de retenção por capítulo para o autor | `lib/notebook/ai.ts`, `notebook_reading_progress.ratio` | variável |
| V2 | Slugs legíveis com redirect 308 | — | ~1 dia |

---

## 4. Plano de execução

### Fase 1: Segurança e integridade (pré-requisito, ~4–6 dias)
1. Top 5 bugs (seção 1), mais `author_id`, reações, fila de moderação dos posts criados por SQL, SSRF e cota no R2.
2. Índices em `post_id`/`item_id` e `posts(created_at desc, id desc)`, com cursor composto (conferir antes no banco).
3. Despublicar (UI e triggers) e `notebook_publication_drafts`.
4. Liberar o acesso ao Sonnet aos donos de tópicos com `writing` (contar quantos são em produção).
5. **Critério de saída:** um teste manual de publicar → editar → cancelar → despublicar → apagar, sem vazamento, mais o advisor de RLS do Supabase limpo.

### Fase 2: Ponte e publicação (MVP, ~6–8 dias)
1. Blocos por referência (`work_part` com `index/total/kind/status`, `publication`, `note_card`), republicação que reusa o `post_id` e o trigger de sincronização do card.
2. Folha "Publicar no Insight" com prévia dupla, cota visível, agendamento e estados no rodapé.
3. Cards por tipo (capítulo, poema, conto, nota) e excerpt que preserva versos.
4. Tipografia de leitura (68ch, `pre-wrap` em poema, contraste de `--muted`) e cache/canonical de `/n`.
5. Recursos MVP: tipo por heurística, gancho, tempo de leitura, progresso e "Continuar", Web Push.
6. **Critério de saída:** um poema com recuos chega idêntico ao feed e à leitura; o capítulo mostra "N de M"; a cota é respeitada sem card perdido.

### Fase 3: Migração de Tópicos e V2 (~5–7 dias e depois contínuo)
1. Backfill idempotente de `writing` → `notebook_items` (privado, com tabela de mapa), validado por amostragem.
2. A aba de Tópicos vira uma lista somente leitura com links para `/n` e `/obra`; depois, retirar `WritingDesk` e o modelo `writing` (manter `writings[]` como backup por 1 ciclo).
3. Extrair `buildInitialWorkspaceData` e os tipos para `lib/` e enxugar `TopicTabsManager`/`TopicWorkspaceView`.
4. Performance do feed: `next/dynamic` para `PostComposer`/`MindMapViewer`/`SharePostModal`, fetch em paralelo, colunas explícitas e reload só quando o usuário mudar.
5. V2: backlinks públicos, preferências por obra, slugs, leitura no celular completa, gancho por LLM e retenção.

### Regras de commit
O que tocar só no Notebook, no feed ou no Supabase é commitado em nome do Victor. Se algo encostar no Nitro, vai num commit separado, como Claude (ver `CLAUDE.md`).
