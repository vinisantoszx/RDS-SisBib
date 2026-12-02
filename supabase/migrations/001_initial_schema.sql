-- ============================================================================
-- SisBib-Choró — Schema Inicial do Banco de Dados (Supabase / PostgreSQL)
-- Baseado no Documento de Requisitos de Software (SRS v1.0)
-- ============================================================================

-- Extensão para geração de UUIDs
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TABELA DE LEITORES (RF01, RF02, RF03, RN07, RNF10)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leitores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL CHECK (char_length(trim(nome)) > 0),
    matricula TEXT NOT NULL UNIQUE CHECK (char_length(trim(matricula)) > 0),
    documento TEXT NOT NULL UNIQUE CHECK (char_length(trim(documento)) > 0),
    data_nascimento DATE NOT NULL,
    telefone TEXT NOT NULL CHECK (char_length(trim(telefone)) > 0),
    suspenso_ate DATE, -- RN04 / RF18: Data final de suspensão por atraso
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_leitores_nome ON public.leitores USING btree (lower(nome));
CREATE INDEX IF NOT EXISTS idx_leitores_matricula ON public.leitores (matricula);
CREATE INDEX IF NOT EXISTS idx_leitores_documento ON public.leitores (documento);

-- ----------------------------------------------------------------------------
-- 2. TABELA DE OBRAS / ACERVO (RF04, RF05, RF06, RF07, RF11, RF13)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.obras (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    titulo TEXT NOT NULL CHECK (char_length(trim(titulo)) > 0),
    autor TEXT NOT NULL CHECK (char_length(trim(autor)) > 0),
    categoria TEXT NOT NULL CHECK (char_length(trim(categoria)) > 0),
    codigo_barras TEXT UNIQUE, -- RF09: Código de barras para leitura óptica
    classificacao_etaria INTEGER CHECK (classificacao_etaria IS NULL OR classificacao_etaria >= 0), -- RF06 / RN05 (NULL = Livre)
    quantidade_total INTEGER NOT NULL CHECK (quantidade_total > 0),
    quantidade_disponivel INTEGER NOT NULL CHECK (quantidade_disponivel >= 0 AND quantidade_disponivel <= quantidade_total),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_obras_titulo ON public.obras USING btree (lower(titulo));
CREATE INDEX IF NOT EXISTS idx_obras_autor ON public.obras USING btree (lower(autor));
CREATE INDEX IF NOT EXISTS idx_obras_categoria ON public.obras USING btree (lower(categoria));
CREATE INDEX IF NOT EXISTS idx_obras_codigo_barras ON public.obras (codigo_barras);

-- ----------------------------------------------------------------------------
-- 3. TABELA DE EMPRÉSTIMOS (RF08 a RF21, RN01 a RN06)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.emprestimos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    leitor_id UUID NOT NULL REFERENCES public.leitores(id) ON DELETE RESTRICT,
    obra_id UUID NOT NULL REFERENCES public.obras(id) ON DELETE RESTRICT,
    codigo_exemplar TEXT, -- Identificador opcional do exemplar físico específico
    data_emprestimo TIMESTAMPTZ NOT NULL DEFAULT now(),
    data_limite DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '14 days')::DATE, -- RN01 / RF10: 14 dias corridos
    data_devolucao TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'devolvido')),
    operador_id UUID REFERENCES auth.users(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emprestimos_leitor_id ON public.emprestimos (leitor_id);
CREATE INDEX IF NOT EXISTS idx_emprestimos_obra_id ON public.emprestimos (obra_id);
CREATE INDEX IF NOT EXISTS idx_emprestimos_status ON public.emprestimos (status);
CREATE INDEX IF NOT EXISTS idx_emprestimos_data_limite ON public.emprestimos (data_limite);

-- ----------------------------------------------------------------------------
-- 4. SEGURANÇA E CONFORMIDADE LGPD (Row Level Security - RNF09, RNF10, RES03)
-- ----------------------------------------------------------------------------
ALTER TABLE public.leitores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emprestimos ENABLE ROW LEVEL SECURITY;

-- Políticas para OBRAS:
-- Qualquer pessoa (mesmo sem login) pode consultar o catálogo e disponibilidade (RF22)
CREATE POLICY "Consulta pública de obras"
    ON public.obras
    FOR SELECT
    TO anon, authenticated
    USING (true);

-- Apenas operadores autenticados (bibliotecário/gestor) podem cadastrar ou editar obras (RNF09)
CREATE POLICY "Gerenciamento de obras por usuários autenticados"
    ON public.obras
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- Políticas para LEITORES:
-- RNF10 / LGPD: Nenhum dado pessoal de leitor é exposto publicamente a usuários anônimos
CREATE POLICY "Acesso a leitores restrito a usuários autenticados"
    ON public.leitores
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- Políticas para EMPRÉSTIMOS:
-- Apenas usuários autenticados acessam a tabela diretamente
CREATE POLICY "Acesso a empréstimos restrito a usuários autenticados"
    ON public.emprestimos
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 5. FUNÇÃO SEGURA PARA CONSULTA PÚBLICA DE EMPRÉSTIMOS PELO LEITOR (RF23, RNF10)
-- Permite ao leitor consultar seus empréstimos em aberto informando apenas
-- documento e data de nascimento, sem expor dados pessoais na tela pública.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consultar_emprestimos_leitor(
    p_documento TEXT,
    p_data_nascimento DATE
)
RETURNS TABLE (
    emprestimo_id UUID,
    titulo_obra TEXT,
    autor_obra TEXT,
    data_emprestimo TIMESTAMPTZ,
    data_limite DATE,
    em_atraso BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        e.id AS emprestimo_id,
        o.titulo AS titulo_obra,
        o.autor AS autor_obra,
        e.data_emprestimo,
        e.data_limite,
        (CURRENT_DATE > e.data_limite) AS em_atraso
    FROM public.emprestimos e
    INNER JOIN public.leitores l ON l.id = e.leitor_id
    INNER JOIN public.obras o ON o.id = e.obra_id
    WHERE l.documento = trim(p_documento)
      AND l.data_nascimento = p_data_nascimento
      AND e.status = 'aberto'
    ORDER BY e.data_limite ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.consultar_emprestimos_leitor(TEXT, DATE) TO anon, authenticated;
