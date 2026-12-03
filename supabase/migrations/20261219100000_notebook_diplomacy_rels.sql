-- ============================================================================
-- Notebook · Worldbuilding: relações de diplomacia entre facções.
-- Novos tipos: guerra (em guerra com), comercio (comércio com), tratado.
-- ============================================================================
alter table public.notebook_entry_links drop constraint if exists notebook_entry_links_rel_check;
alter table public.notebook_entry_links add constraint notebook_entry_links_rel_check
  check (rel in ('pai', 'conjuge', 'irmao', 'aliado', 'inimigo', 'conhece', 'mentor', 'membro', 'mora', 'outro',
                 'governa', 'vassalo', 'parte', 'fundou', 'venera', 'criou', 'rival',
                 'guerra', 'comercio', 'tratado'));
