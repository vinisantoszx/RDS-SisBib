-- ============================================================================
-- SisBib-Choró — Tabela de Notificações (Avisos de Atraso e Lembretes)
-- Execute no SQL Editor do Supabase após 001_initial_schema.sql.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notificacoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    emprestimo_id UUID NOT NULL REFERENCES public.emprestimos(id) ON DELETE CASCADE,
    leitor_id UUID NOT NULL REFERENCES public.leitores(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL CHECK (tipo IN ('lembrete_devolucao', 'aviso_atraso')),
    telefone_destino TEXT NOT NULL,
    mensagem TEXT NOT NULL,
    canal TEXT NOT NULL DEFAULT 'whatsapp' CHECK (canal IN ('whatsapp', 'sms', 'webhook')),
    status TEXT NOT NULL DEFAULT 'enviada' CHECK (status IN ('pendente', 'enviada', 'falha')),
    enviada_em TIMESTAMPTZ DEFAULT now(),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_notificacao_emprestimo_tipo UNIQUE (emprestimo_id, tipo)
);

CREATE INDEX IF NOT EXISTS idx_notificacoes_emprestimo ON public.notificacoes (emprestimo_id);
CREATE INDEX IF NOT EXISTS idx_notificacoes_leitor ON public.notificacoes (leitor_id);
CREATE INDEX IF NOT EXISTS idx_notificacoes_tipo ON public.notificacoes (tipo);

-- Conformidade LGPD: contém telefone do leitor, portanto restrito a usuários autenticados
ALTER TABLE public.notificacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Acesso a notificações restrito a usuários autenticados"
    ON public.notificacoes
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);
