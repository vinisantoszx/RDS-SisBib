-- ============================================================================
-- SisBib-Choró — Fluxo Completo de Empréstimo (Solicitação, Entrega e Cancelamento)
-- Execute no SQL Editor do Supabase após 003_conta_leitor.sql.
-- ============================================================================

-- 1. Ampliar os status permitidos na tabela emprestimos
--    solicitado -> leitor pediu online, exemplar reservado aguardando retirada na recepção
--    aberto     -> exemplar entregue ao leitor, prazo de 14 dias em curso
--    devolvido  -> exemplar devolvido à biblioteca
--    cancelado  -> solicitação cancelada antes da retirada (exemplar devolvido ao estoque)
ALTER TABLE public.emprestimos
    DROP CONSTRAINT IF EXISTS emprestimos_status_check;

ALTER TABLE public.emprestimos
    ADD CONSTRAINT emprestimos_status_check
    CHECK (status IN ('solicitado', 'aberto', 'devolvido', 'cancelado'));

-- 2. Atualizar RPC de solicitação de empréstimo pelo leitor autenticado
DROP FUNCTION IF EXISTS public.solicitar_emprestimo_leitor(UUID);

CREATE OR REPLACE FUNCTION public.solicitar_emprestimo_leitor(p_obra_id UUID)
RETURNS TABLE (
    emprestimo_id UUID,
    data_limite DATE,
    titulo_obra TEXT,
    status_emprestimo TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_leitor public.leitores%ROWTYPE;
    v_obra public.obras%ROWTYPE;
    v_ativos INT;
    v_atrasados INT;
    v_idade INT;
    v_novo_id UUID;
    v_data_limite DATE;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Faça login para solicitar um empréstimo.';
    END IF;

    SELECT l.* INTO v_leitor
    FROM public.leitores l
    WHERE l.user_id = auth.uid();

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Cadastro de leitor não encontrado para esta conta.';
    END IF;

    -- Bloqueio por devolução em atraso (qualificado com alias e. para evitar ambiguidade com o retorno data_limite)
    SELECT COUNT(*) INTO v_atrasados
    FROM public.emprestimos e
    WHERE e.leitor_id = v_leitor.id
      AND e.status = 'aberto'
      AND e.data_limite < CURRENT_DATE;

    IF v_atrasados > 0 THEN
        RAISE EXCEPTION 'Você possui % devolução(ões) em atraso. Regularize na biblioteca antes de solicitar novos livros.', v_atrasados;
    END IF;

    -- Bloqueio por suspensão ativa
    IF v_leitor.suspenso_ate IS NOT NULL AND v_leitor.suspenso_ate >= CURRENT_DATE THEN
        RAISE EXCEPTION 'Sua conta está suspensa para novos empréstimos até %.', to_char(v_leitor.suspenso_ate, 'DD/MM/YYYY');
    END IF;

    -- Limite máximo de 3 livros simultâneos (somando solicitados + abertos)
    SELECT COUNT(*) INTO v_ativos
    FROM public.emprestimos e
    WHERE e.leitor_id = v_leitor.id
      AND e.status IN ('solicitado', 'aberto');

    IF v_ativos >= 3 THEN
        RAISE EXCEPTION 'Limite atingido: você já possui 3 obras entre empréstimos ativos e solicitações pendentes.';
    END IF;

    -- Impede solicitar duas vezes a mesma obra enquanto já estiver solicitada ou emprestada
    IF EXISTS (
        SELECT 1
        FROM public.emprestimos e
        WHERE e.leitor_id = v_leitor.id
          AND e.obra_id = p_obra_id
          AND e.status IN ('solicitado', 'aberto')
    ) THEN
        RAISE EXCEPTION 'Você já possui uma solicitação ou empréstimo ativo para esta obra.';
    END IF;

    -- Trava a linha da obra para atualização atômica do estoque
    SELECT o.* INTO v_obra
    FROM public.obras o
    WHERE o.id = p_obra_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Obra não encontrada no acervo.';
    END IF;

    IF v_obra.quantidade_disponivel <= 0 THEN
        RAISE EXCEPTION 'A obra "%" não possui exemplares disponíveis no momento.', v_obra.titulo;
    END IF;

    -- Classificação etária
    IF v_obra.classificacao_etaria IS NOT NULL AND v_obra.classificacao_etaria > 0 THEN
        v_idade := date_part('year', age(CURRENT_DATE, v_leitor.data_nascimento))::INT;
        IF v_idade < v_obra.classificacao_etaria THEN
            RAISE EXCEPTION 'Empréstimo não permitido: esta obra tem classificação indicativa de % anos.', v_obra.classificacao_etaria;
        END IF;
    END IF;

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
        'solicitado'
    )
    RETURNING id INTO v_novo_id;

    UPDATE public.obras o
    SET quantidade_disponivel = o.quantidade_disponivel - 1,
        atualizado_em = now()
    WHERE o.id = v_obra.id;

    RETURN QUERY SELECT v_novo_id, v_data_limite, v_obra.titulo, 'solicitado'::TEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.solicitar_emprestimo_leitor(UUID) TO authenticated;

-- 3. RPC para o leitor cancelar sua própria solicitação antes da retirada
CREATE OR REPLACE FUNCTION public.cancelar_solicitacao_leitor(p_emprestimo_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_emp public.emprestimos%ROWTYPE;
    v_leitor_id UUID;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Autenticação obrigatória.';
    END IF;

    SELECT l.id INTO v_leitor_id
    FROM public.leitores l
    WHERE l.user_id = auth.uid();

    SELECT e.* INTO v_emp
    FROM public.emprestimos e
    WHERE e.id = p_emprestimo_id
      AND e.leitor_id = v_leitor_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Solicitação não encontrada.';
    END IF;

    IF v_emp.status <> 'solicitado' THEN
        RAISE EXCEPTION 'Apenas solicitações ainda não retiradas podem ser canceladas.';
    END IF;

    UPDATE public.emprestimos e
    SET status = 'cancelado'
    WHERE e.id = v_emp.id;

    UPDATE public.obras o
    SET quantidade_disponivel = LEAST(o.quantidade_total, o.quantidade_disponivel + 1),
        atualizado_em = now()
    WHERE o.id = v_emp.obra_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancelar_solicitacao_leitor(UUID) TO authenticated;

-- Recarrega o cache do schema da API PostgREST no Supabase
NOTIFY pgrst, 'reload schema';
