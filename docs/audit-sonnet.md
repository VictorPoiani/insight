# Auditoria Sonnet (Notebook) — 2026-12-24

Relatórios de 3 subagentes (UX, dados, bugs) que chegaram nesta sessão. Análise estática; o banco de produção não foi consultado.
Formato: `arquivo:linha | problema | solução`.

## Dados e storage

1. `supabase/migrations/20261203100000_notebook_foundation.sql:125` | O purge marca como apagado um anexo que ainda é usado em outra nota, canvas ou capa (o reuso por sha256 em `lib/notebook/canvasMedia.ts:79,110` ignora `deleted_at`), e o arquivo sai do R2 30 dias depois. | Checar se o anexo ainda é usado antes de apagar e limpar `deleted_at` quando ele for reusado.
2. `src/app/api/notebook/publish/confirm/route.ts:15` | Não há como despublicar `/n/[id]`: apagar a nota ou o post deixa `is_public=true`, e uma nota na lixeira continua pública. | Criar uma ação de despublicar e um gatilho que despublique quando a nota for arquivada ou apagada.
3. `src/app/api/notebook/works/route.ts:72` | Apagar a obra, despublicar uma parte (:115) ou restringir a visibilidade não mexe no post do feed, que continua público com capa e trecho. | Ocultar ou apagar o `post_id` das partes nesses três casos.
4. `src/app/api/account/delete/route.ts:42` | Excluir a conta não apaga os objetos do R2, que ficam órfãos e ainda acessíveis pela URL pública. | Remover `users/{uid}/` do R2 antes de apagar o perfil.
5. `supabase/migrations/20261121000000_contributor_perks_nitro.sql:288` | A cota vale só por arquivo, e uploads órfãos nunca são limpos. | Teto total por perfil e uma varredura periódica de órfãos.
6. `supabase/migrations/20261127100000_notebook_snapshots.sql:34` | Até 40 versões automáticas e 60 nomeadas por nota, de até 2 MB cada, e `blocks`/`data` das revisões sem limite: risco de estourar os 500 MB do free tier. | Limitar o tamanho, reduzir a retenção e impor um teto de bytes por usuário.
7. `src/components/notebook/NotebookApp.tsx:796` | Os vínculos `[[ ]]` dependem do título, e renomear só reescreve o markdown. | Reescrever também `html`, `blocks` e a sinopse, ou vincular por id.
8. `supabase/migrations/20261206100000_notebook_publications.sql:19` | As FKs `post_id` e `item_id` não têm índice (o que deixa o ON DELETE SET NULL lento). | Criar os índices.

## Bugs

1. `src/app/api/notebook/publish/route.ts:64` | O `prepare` já reescreve o html de uma publicação pública, então um rascunho aparece em `/n/[id]` mesmo que o autor cancele. | Guardar o rascunho à parte e só promover no `/confirm`.
2. `src/lib/notebook/useNotebook.ts:815` | A detecção de conflito ignora `blocks`, então uma edição feita em outro aparelho é sobrescrita. | Comparar `blocks` também.
3. `src/lib/notebook/interop.ts:521` | Se o `loadFull` falha, o backup .zip grava a nota vazia sem avisar. | Abortar ou listar a nota como falha.
4. `src/components/feed/TopicWorkspaceView.tsx:429` | Depois de um upload, o `data` antigo do closure é salvo e desfaz as edições feitas durante o envio. | Usar `setData` funcional ou uma ref.
5. `src/components/notebook/map/MapStudio.tsx:269` | Backspace digitado no editor apaga o item selecionado no mapa. | Ignorar `[contenteditable]` e `[role=dialog]`.
6. `src/lib/notebook/useNotebook.ts:1278` | Restaurar uma pasta traz de volta filhos que tinham sido apagados separadamente. | Restaurar só os filhos com o mesmo `archived_at`.
7. `src/components/feed/TopicWorkspaceView.tsx:254` | O cartão do mapa mental salta ao ser arrastado. | Guardar o offset no `pointerdown`.

## UX

1. `src/components/notebook/publish/WorkPublisher.tsx:392` | Não há prévia da parte como o leitor vai vê-la, e a "Prova final" usa outro montador (`buildPublication`) e não chama `flushAll`. | Botão "Prévia" usando `buildPart` + `flushAll`.
2. `src/components/notebook/publish/WorkPublisher.tsx:180` | Publicar pela obra não marca o capítulo como `publicado`, e o publicador ignora o status "pronto". | Mostrar o status, oferecer "Selecionar prontos" e marcar como publicado.
3. `src/components/notebook/publish/WorkPublisher.tsx:241` | Esc ou clique fora fecham o modal e descartam as alterações sem aviso. | Confirmar antes de fechar quando houver alterações (`dirty`).
4. `src/components/notebook/WriterMode.tsx:587` | Apagar o título insere "Sem título" no meio da digitação, e renomear ali não atualiza os `[[links]]`. | Reusar o `TitleInput` (rascunho local + rename no blur).
5. `src/components/notebook/FileExplorer.tsx:499` | Mover itens depende de arrastar (ruim no toque). | Adicionar "Mover para…" no menu, com busca.
6. `src/components/notebook/WriterMode.tsx:735` | A prévia só abre por Ctrl+Alt+R. | Botão "Prévia" visível ao lado de "Publicar".
7. `src/components/notebook/publish/WorkPublisher.tsx:120` | A capa do publicador e a do livro não se sincronizam. | Gravar `coverUrl` no livro e oferecer "Usar capa do livro".
8. `src/components/notebook/WriterMode.tsx:427` | A meta do capítulo herda a meta diária do livro e não pode ser editada. | Tornar a meta do rodapé editável (`data.wordGoal`).
