-- ============================================================================
-- SisBib-Choró — Contas de Leitores, Perfis de Acesso e Empréstimo Online
-- Execute no SQL Editor do Supabase após 001_initial_schema.sql.
-- ============================================================================

-- 1. Vínculo opcional entre leitor e conta do Supabase Auth
ALTER TABLE public.leitores
    ADD COLUMN IF NOT EXISTS user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_leitores_user_id ON public.leitores (user_id);

-- 2. Tabela de perfis de acesso (separa leitores da equipe da biblioteca)
CREATE TABLE IF NOT EXISTS public.perfis (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'leitor' CHECK (role IN ('leitor', 'bibliotecario', 'gestor')),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.perfis ENABLE ROW LEVEL SECURITY;

-- Preserva o acesso administrativo de contas já criadas anteriormente no Supabase Auth
INSERT INTO public.perfis (user_id, role)
SELECT id, 'bibliotecario'
FROM auth.users
ON CONFLICT (user_id) DO NOTHING;

-- 3. Função auxiliar para verificar se o usuário autenticado é da equipe (bibliotecário ou gestor)
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.perfis
        WHERE user_id = auth.uid()
          AND role IN ('bibliotecario', 'gestor')
    );
$$;

GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

-- Políticas de RLS para perfis
DROP POLICY IF EXISTS "Usuário vê o próprio perfil" ON public.perfis;
CREATE POLICY "Usuário vê o próprio perfil"
    ON public.perfis
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid() OR public.is_staff());

-- 4. Atualização das políticas RLS para separar permissões de Leitor vs Equipe (LGPD)

-- OBRAS: consulta pública liberada; criação/edição/remoção apenas para a equipe
DROP POLICY IF EXISTS "Gerenciamento de obras por usuários autenticados" ON public.obras;
DROP POLICY IF EXISTS "Gerenciamento de obras pela equipe" ON public.obras;
CREATE POLICY "Gerenciamento de obras pela equipe"
    ON public.obras
    FOR ALL
    TO authenticated
    USING (public.is_staff())
    WITH CHECK (public.is_staff());

-- LEITORES: equipe acessa todos; leitor autenticado vê e atualiza apenas o próprio cadastro
DROP POLICY IF EXISTS "Acesso a leitores restrito a usuários autenticados" ON public.leitores;
DROP POLICY IF EXISTS "Equipe gerencia todos os leitores" ON public.leitores;
DROP POLICY IF EXISTS "Leitor vê o próprio cadastro" ON public.leitores;
DROP POLICY IF EXISTS "Leitor atualiza próprio telefone" ON public.leitores;

CREATE POLICY "Equipe gerencia todos os leitores"
    ON public.leitores
    FOR ALL
    TO authenticated
    USING (public.is_staff())
    WITH CHECK (public.is_staff());

CREATE POLICY "Leitor vê o próprio cadastro"
    ON public.leitores
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Leitor atualiza próprio telefone"
    ON public.leitores
    FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- EMPRÉSTIMOS: equipe acessa todos; leitor vê apenas os próprios empréstimos
DROP POLICY IF EXISTS "Acesso a empréstimos restrito a usuários autenticados" ON public.emprestimos;
DROP POLICY IF EXISTS "Equipe gerencia todos os empréstimos" ON public.emprestimos;
DROP POLICY IF EXISTS "Leitor vê os próprios empréstimos" ON public.emprestimos;

CREATE POLICY "Equipe gerencia todos os empréstimos"
    ON public.emprestimos
    FOR ALL
    TO authenticated
    USING (public.is_staff())
    WITH CHECK (public.is_staff());

CREATE POLICY "Leitor vê os próprios empréstimos"
    ON public.emprestimos
    FOR SELECT
    TO authenticated
    USING (
        leitor_id IN (
            SELECT id FROM public.leitores WHERE user_id = auth.uid()
        )
    );

-- NOTIFICAÇÕES (se a tabela já existir): apenas equipe
DO $$
BEGIN
    IF to_regclass('public.notificacoes') IS NOT NULL THEN
        EXECUTE 'DROP POLICY IF EXISTS "Acesso a notificações restrito a usuários autenticados" ON public.notificacoes';
        EXECUTE 'DROP POLICY IF EXISTS "Equipe gerencia notificações" ON public.notificacoes';
        EXECUTE 'CREATE POLICY "Equipe gerencia notificações" ON public.notificacoes FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff())';
    END IF;
END $$;

-- 5. Trigger automático ao criar nova conta no Supabase Auth
-- Cria o perfil e cadastra/vincula o leitor automaticamente usando os metadados do cadastro
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role TEXT;
    v_nome TEXT;
    v_documento TEXT;
    v_data_nascimento DATE;
    v_telefone TEXT;
    v_matricula TEXT;
    v_leitor_existente UUID;
BEGIN
    v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'leitor');
    IF v_role NOT IN ('leitor', 'bibliotecario', 'gestor') THEN
        v_role := 'leitor';
    END IF;

    INSERT INTO public.perfis (user_id, role)
    VALUES (NEW.id, v_role)
    ON CONFLICT (user_id) DO NOTHING;

    IF v_role = 'leitor' THEN
        v_nome := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'nome', '')), '');
        v_documento := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'documento', '')), '');
        v_telefone := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'telefone', '')), '');

        IF COALESCE(NEW.raw_user_meta_data->>'data_nascimento', '') <> '' THEN
            v_data_nascimento := (NEW.raw_user_meta_data->>'data_nascimento')::DATE;
        END IF;

        IF v_nome IS NOT NULL AND v_documento IS NOT NULL AND v_data_nascimento IS NOT NULL AND v_telefone IS NOT NULL THEN
            -- Se o bibliotecário já havia cadastrado este leitor pelo documento, apenas vincula a conta
            SELECT id INTO v_leitor_existente
            FROM public.leitores
            WHERE documento = v_documento
              AND user_id IS NULL
            LIMIT 1;

            IF v_leitor_existente IS NOT NULL THEN
                UPDATE public.leitores
                SET user_id = NEW.id,
                    telefone = v_telefone,
                    atualizado_em = now()
                WHERE id = v_leitor_existente;
            ELSE
                v_matricula := COALESCE(
                    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'matricula', '')), ''),
                    to_char(CURRENT_DATE, 'YYYY') || lpad((floor(random() * 900000) + 100000)::INT::TEXT, 6, '0')
                );

                INSERT INTO public.leitores (
                    user_id,
                    nome,
                    matricula,
                    documento,
                    data_nascimento,
                    telefone
                )
                VALUES (
                    NEW.id,
                    v_nome,
                    v_matricula,
                    v_documento,
                    v_data_nascimento,
                    v_telefone
                )
                ON CONFLICT (documento) DO NOTHING;
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_auth_user();

-- 6. RPC segura para o leitor autenticado solicitar empréstimo de uma obra disponível
-- Aplica atomicamente todas as regras de negócio no banco (limite, atrasos, suspensão, idade e estoque)
CREATE OR REPLACE FUNCTION public.solicitar_emprestimo_leitor(p_obra_id UUID)
RETURNS TABLE (
    emprestimo_id UUID,
    data_limite DATE,
    titulo_obra TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_leitor public.leitores%ROWTYPE;
    v_obra public.obras%ROWTYPE;
    v_abertos INT;
    v_atrasados INT;
    v_idade INT;
    v_novo_id UUID;
    v_data_limite DATE;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Faça login para solicitar um empréstimo.';
    END IF;

    SELECT * INTO v_leitor
    FROM public.leitores
    WHERE user_id = auth.uid();

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Cadastro de leitor não encontrado para esta conta.';
    END IF;

    -- Regra: bloqueio por empréstimo em atraso
    SELECT COUNT(*) INTO v_atrasados
    FROM public.emprestimos e
    WHERE e.leitor_id = v_leitor.id
      AND e.status = 'aberto'
      AND e.data_limite < CURRENT_DATE;

    IF v_atrasados > 0 THEN
        RAISE EXCEPTION 'Você possui % devolução(ões) em atraso. Regularize na biblioteca antes de retirar novos livros.', v_atrasados;
    END IF;

    -- Regra: suspensão ativa
    IF v_leitor.suspenso_ate IS NOT NULL AND v_leitor.suspenso_ate >= CURRENT_DATE THEN
        RAISE EXCEPTION 'Sua conta está suspensa para novos empréstimos até %.', to_char(v_leitor.suspenso_ate, 'DD/MM/YYYY');
    END IF;

    -- Regra: limite máximo de 3 livros simultâneos
    SELECT COUNT(*) INTO v_abertos
    FROM public.emprestimos
    WHERE leitor_id = v_leitor.id
      AND status = 'aberto';

    IF v_abertos >= 3 THEN
        RAISE EXCEPTION 'Limite atingido: você já possui 3 obras emprestadas simultaneamente.';
    END IF;

    -- Trava linha da obra para atualização atômica de estoque
    SELECT * INTO v_obra
    FROM public.obras
    WHERE id = p_obra_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Obra não encontrada no acervo.';
    END IF;

    IF v_obra.quantidade_disponivel <= 0 THEN
        RAISE EXCEPTION 'A obra "%" não possui exemplares disponíveis no momento.', v_obra.titulo;
    END IF;

    -- Regra: classificação etária
    IF v_obra.classificacao_etaria IS NOT NULL AND v_obra.classificacao_etaria > 0 THEN
        v_idade := date_part('year', age(CURRENT_DATE, v_leitor.data_nascimento))::INT;
        IF v_idade < v_obra.classificacao_etaria THEN
            RAISE EXCEPTION 'Empréstimo não permitido: esta obra tem classificação indicativa de % anos.', v_obra.classificacao_etaria;
        END IF;
    END IF;

    -- Prazo padrão de 14 dias corridos
    v_data_limite := (CURRENT_DATE + INTERVAL '14 days')::DATE;

    INSERT INTO public.emprestimos (
        leitor_id,
        obra_id,
        codigo_exemplar,
        data_emprestimo,
        data_limite,
        status
    )
    VALUES (
        v_leitor.id,
        v_obra.id,
        v_obra.codigo_barras,
        now(),
        v_data_limite,
        'aberto'
    )
    RETURNING id INTO v_novo_id;

    UPDATE public.obras
    SET quantidade_disponivel = quantidade_disponivel - 1,
        atualizado_em = now()
    WHERE id = v_obra.id;

    RETURN QUERY SELECT v_novo_id, v_data_limite, v_obra.titulo;
END;
$$;

GRANT EXECUTE ON FUNCTION public.solicitar_emprestimo_leitor(UUID) TO authenticated;
