-- Início REAL da produção do item (botão "Iniciar" na tela da Linha).
-- O fim real já existe: order_items.completed_at (botão ✓).
-- Usado nos indicadores de tempo por etapa (fila do PCP, produção etc.).
-- Execute no SQL Editor do Supabase (Production). Não apaga dados.

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS production_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS production_started_by uuid;

COMMENT ON COLUMN order_items.production_started_at IS
  'Quando a produção do item realmente começou (botão Iniciar na tela da Linha).';
COMMENT ON COLUMN order_items.production_started_by IS
  'Quem clicou em Iniciar (profiles.id).';

-- Atualiza o cache do PostgREST para a API enxergar as colunas novas.
NOTIFY pgrst, 'reload schema';
