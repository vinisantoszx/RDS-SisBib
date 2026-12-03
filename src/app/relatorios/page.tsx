"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Emprestimo, Leitor, Obra } from "@/types/database";

function getMesAtualRange(): { inicio: string; fim: string } {
  const agora = new Date();
  const inicio = new Date(agora.getFullYear(), agora.getMonth(), 1);
  const fim = new Date(agora.getFullYear(), agora.getMonth() + 1, 0);
  return {
    inicio: inicio.toISOString().split("T")[0],
    fim: fim.toISOString().split("T")[0],
  };
}

export default function RelatoriosSecretariaPage() {
  const defaultRange = useMemo(() => getMesAtualRange(), []);
  const [dataInicio, setDataInicio] = useState(defaultRange.inicio);
  const [dataFim, setDataFim] = useState(defaultRange.fim);

  const [obras, setObras] = useState<Obra[]>([]);
  const [leitores, setLeitores] = useState<Leitor[]>([]);
  const [emprestimos, setEmprestimos] = useState<Emprestimo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregarDados = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const supabase = createClient();
      const [obrasRes, leitoresRes, emprestimosRes] = await Promise.all([
        supabase.from("obras").select("*"),
        supabase.from("leitores").select("id, criado_em"),
        supabase.from("emprestimos").select("*"),
      ]);

      if (obrasRes.error) throw obrasRes.error;
      if (leitoresRes.error) throw leitoresRes.error;
      if (emprestimosRes.error) throw emprestimosRes.error;

      setObras((obrasRes.data as Obra[]) ?? []);
      setLeitores((leitoresRes.data as Leitor[]) ?? []);
      setEmprestimos((emprestimosRes.data as Emprestimo[]) ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao carregar relatórios.";
      setErro(`Não foi possível consultar os indicadores: ${msg}`);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  const dentroDoPeriodo = useCallback(
    (isoDate: string | null) => {
      if (!isoDate) return false;
      const dia = isoDate.split("T")[0];
      return dia >= dataInicio && dia <= dataFim;
    },
    [dataInicio, dataFim]
  );

  const emprestimosEfetivados = useMemo(
    () => emprestimos.filter((e) => e.status === "aberto" || e.status === "devolvido"),
    [emprestimos]
  );

  const emprestimosNoPeriodo = useMemo(
    () => emprestimosEfetivados.filter((e) => dentroDoPeriodo(e.data_emprestimo)),
    [emprestimosEfetivados, dentroDoPeriodo]
  );

  const obrasCatalogadasNoPeriodo = useMemo(
    () => obras.filter((o) => dentroDoPeriodo(o.criado_em)).length,
    [obras, dentroDoPeriodo]
  );

  const leitoresCadastradosNoPeriodo = useMemo(
    () => leitores.filter((l) => dentroDoPeriodo(l.criado_em)).length,
    [leitores, dentroDoPeriodo]
  );

  const { totalDevolucoesPeriodo, devolucoesAtrasoPeriodo, percentualAtraso } = useMemo(() => {
    const devolucoesPeriodo = emprestimos.filter(
      (e) => e.status === "devolvido" && dentroDoPeriodo(e.data_devolucao)
    );
    const emAtraso = devolucoesPeriodo.filter((e) => {
      if (!e.data_devolucao) return false;
      const diaDevolucao = e.data_devolucao.split("T")[0];
      return diaDevolucao > e.data_limite;
    });
    const pct =
      devolucoesPeriodo.length > 0
        ? ((emAtraso.length / devolucoesPeriodo.length) * 100).toFixed(1)
        : "0.0";

    return {
      totalDevolucoesPeriodo: devolucoesPeriodo.length,
      devolucoesAtrasoPeriodo: emAtraso.length,
      percentualAtraso: pct,
    };
  }, [emprestimos, dentroDoPeriodo]);

  const rankingObras = useMemo(() => {
    const contagemPorObra = new Map<string, number>();
    for (const emp of emprestimosNoPeriodo) {
      contagemPorObra.set(emp.obra_id, (contagemPorObra.get(emp.obra_id) ?? 0) + 1);
    }

    return obras
      .map((obra) => ({
        ...obra,
        qtdEmprestimos: contagemPorObra.get(obra.id) ?? 0,
      }))
      .sort((a, b) => b.qtdEmprestimos - a.qtdEmprestimos || a.titulo.localeCompare(b.titulo));
  }, [obras, emprestimosNoPeriodo]);

  const maiorQtd = rankingObras[0]?.qtdEmprestimos || 0;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-950">
            Relatórios Gerenciais
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Indicadores de movimentação do acervo para a Secretaria Municipal de Cultura e Educação.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-2 bg-white px-3 py-1.5 rounded-md border border-stone-300 text-xs text-stone-700">
            <label className="flex items-center gap-1.5">
              <span className="text-stone-500">De</span>
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="bg-transparent text-stone-900 font-medium focus:outline-none"
              />
            </label>
            <span className="text-stone-300" aria-hidden="true">
              |
            </span>
            <label className="flex items-center gap-1.5">
              <span className="text-stone-500">Até</span>
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="bg-transparent text-stone-900 font-medium focus:outline-none"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={carregarDados}
            disabled={carregando}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${carregando ? "animate-spin" : ""}`} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {erro && (
        <div
          role="alert"
          className="bg-white border border-stone-200 border-l-4 border-l-red-700 rounded-md p-4 text-sm text-stone-800 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
          <span>{erro}</span>
        </div>
      )}

      {carregando ? (
        <div className="bg-white border border-stone-200 rounded-md py-14 text-center flex flex-col items-center gap-2 text-stone-500">
          <Loader2 className="w-5 h-5 animate-spin text-brand-700" />
          <p className="text-sm">Calculando indicadores do período...</p>
        </div>
      ) : (
        <>
          <div className="bg-white border border-stone-200 rounded-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Empréstimos no período
              </p>
              <p className="text-3xl font-semibold text-stone-950 mt-2 tabular-nums">
                {emprestimosNoPeriodo.length}
              </p>
              <p className="text-xs text-stone-500 mt-1 tabular-nums">
                Total acumulado: {emprestimosEfetivados.length}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Obras catalogadas
              </p>
              <p className="text-3xl font-semibold text-stone-950 mt-2 tabular-nums">
                {obrasCatalogadasNoPeriodo}
              </p>
              <p className="text-xs text-stone-500 mt-1 tabular-nums">
                Total no acervo: {obras.length}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Novos leitores
              </p>
              <p className="text-3xl font-semibold text-stone-950 mt-2 tabular-nums">
                {leitoresCadastradosNoPeriodo}
              </p>
              <p className="text-xs text-stone-500 mt-1 tabular-nums">
                Total cadastrados: {leitores.length}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Devoluções em atraso
              </p>
              <p className="text-3xl font-semibold text-stone-950 mt-2 tabular-nums">
                {percentualAtraso}%
              </p>
              <p className="text-xs text-stone-500 mt-1 tabular-nums">
                {devolucoesAtrasoPeriodo} de {totalDevolucoesPeriodo} devolução(ões)
              </p>
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-md">
            <div className="px-5 py-4 border-b border-stone-200">
              <h2 className="text-base font-semibold text-stone-950">
                Obras mais emprestadas no período
              </h2>
            </div>

            {rankingObras.length === 0 ? (
              <p className="text-sm text-stone-500 py-10 text-center">
                Nenhuma obra catalogada no acervo até o momento.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-medium uppercase tracking-wider text-stone-500">
                      <th className="py-2.5 px-4 w-14">#</th>
                      <th className="py-2.5 px-4">Obra</th>
                      <th className="py-2.5 px-4">Autor(a)</th>
                      <th className="py-2.5 px-4">Categoria</th>
                      <th className="py-2.5 px-4 text-right w-48">Empréstimos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {rankingObras.map((obra, index) => {
                      const largura =
                        maiorQtd > 0 ? Math.round((obra.qtdEmprestimos / maiorQtd) * 100) : 0;
                      return (
                        <tr key={obra.id} className="hover:bg-stone-50/60">
                          <td className="py-3 px-4 tabular-nums text-stone-400 font-medium">
                            {index + 1}
                          </td>
                          <td className="py-3 px-4 font-medium text-stone-950">{obra.titulo}</td>
                          <td className="py-3 px-4 text-stone-600">{obra.autor}</td>
                          <td className="py-3 px-4 text-stone-600">{obra.categoria}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-3">
                              <div className="hidden sm:block w-24 h-1.5 bg-stone-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-brand-700"
                                  style={{ width: `${largura}%` }}
                                />
                              </div>
                              <span className="tabular-nums font-semibold text-stone-900 min-w-[2ch] text-right">
                                {obra.qtdEmprestimos}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
