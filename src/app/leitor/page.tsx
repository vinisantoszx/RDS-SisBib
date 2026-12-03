"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatarDataBR, REGRAS_NEGOCIO } from "@/lib/regras-negocio";
import { Emprestimo, Leitor } from "@/types/database";

export default function AreaLeitorPage() {
  const [leitor, setLeitor] = useState<Leitor | null>(null);
  const [emprestimos, setEmprestimos] = useState<Emprestimo[]>([]);
  const [telefoneEdit, setTelefoneEdit] = useState("");
  const [salvandoTel, setSalvandoTel] = useState(false);
  const [cancelandoId, setCancelandoId] = useState<string | null>(null);

  const [carregando, setCarregando] = useState(true);
  const [feedback, setFeedback] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(
    null
  );

  const carregarConta = useCallback(async () => {
    setCarregando(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data: leitorData, error: leitorErr } = await supabase
        .from("leitores")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (leitorErr) throw leitorErr;

      if (!leitorData) {
        setLeitor(null);
        setEmprestimos([]);
        return;
      }

      const leitorAtual = leitorData as Leitor;
      setLeitor(leitorAtual);
      setTelefoneEdit(leitorAtual.telefone);

      const { data: empData, error: empErr } = await supabase
        .from("emprestimos")
        .select("*, obra:obras(id, titulo, autor, classificacao_etaria)")
        .eq("leitor_id", leitorAtual.id)
        .order("data_emprestimo", { ascending: false });

      if (empErr) throw empErr;

      setEmprestimos((empData as unknown as Emprestimo[]) ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao carregar seus dados.";
      setFeedback({
        tipo: "erro",
        texto: `Não foi possível carregar sua conta: ${msg}`,
      });
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarConta();
  }, [carregarConta]);

  async function handleAtualizarTelefone(e: React.FormEvent) {
    e.preventDefault();
    if (!leitor || !telefoneEdit.trim()) return;

    setSalvandoTel(true);
    setFeedback(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("leitores")
        .update({
          telefone: telefoneEdit.trim(),
          atualizado_em: new Date().toISOString(),
        })
        .eq("id", leitor.id);

      if (error) throw error;

      setLeitor({ ...leitor, telefone: telefoneEdit.trim() });
      setFeedback({ tipo: "sucesso", texto: "Telefone de contato atualizado com sucesso." });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao atualizar telefone.";
      setFeedback({ tipo: "erro", texto: msg });
    } finally {
      setSalvandoTel(false);
    }
  }

  async function handleCancelarSolicitacao(emprestimoId: string) {
    setCancelandoId(emprestimoId);
    setFeedback(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("cancelar_solicitacao_leitor", {
        p_emprestimo_id: emprestimoId,
      });

      if (error) throw error;

      setEmprestimos((prev) =>
        prev.map((e) => (e.id === emprestimoId ? { ...e, status: "cancelado" } : e))
      );
      setFeedback({
        tipo: "sucesso",
        texto: "Solicitação cancelada. O exemplar voltou a ficar disponível no acervo.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível cancelar a solicitação.";
      setFeedback({ tipo: "erro", texto: msg });
    } finally {
      setCancelandoId(null);
    }
  }

  const hojeStr = new Date().toISOString().split("T")[0];
  const solicitacoesPendentes = emprestimos.filter((e) => e.status === "solicitado");
  const emprestimosAbertos = emprestimos.filter((e) => e.status === "aberto");
  const historicoDevolvidos = emprestimos.filter((e) => e.status === "devolvido");
  const totalEmUso = solicitacoesPendentes.length + emprestimosAbertos.length;

  const temAtraso = emprestimosAbertos.some((e) => e.data_limite < hojeStr);
  const estaSuspenso = Boolean(leitor?.suspenso_ate && leitor.suspenso_ate >= hojeStr);

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-950">
            Minha conta
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Acompanhe sua matrícula, solicitações de retirada, empréstimos ativos e histórico.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={carregarConta}
            disabled={carregando}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${carregando ? "animate-spin" : ""}`} />
            <span>Atualizar</span>
          </button>

          <Link
            href="/"
            className="inline-flex items-center px-3.5 py-2 rounded-md bg-brand-700 hover:bg-brand-800 text-white text-xs font-medium transition"
          >
            Pedir empréstimo no catálogo
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`bg-white border border-stone-200 border-l-4 rounded-md p-4 text-sm flex items-start gap-3 ${
            feedback.tipo === "sucesso" ? "border-l-emerald-700" : "border-l-red-700"
          }`}
        >
          {feedback.tipo === "sucesso" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <span className="text-stone-800">{feedback.texto}</span>
        </div>
      )}

      {carregando ? (
        <div className="bg-white border border-stone-200 rounded-md py-14 text-center flex flex-col items-center gap-2 text-stone-500">
          <Loader2 className="w-5 h-5 animate-spin text-brand-700" />
          <p className="text-sm">Carregando sua conta...</p>
        </div>
      ) : !leitor ? (
        <div className="bg-white border border-stone-200 rounded-md p-6 space-y-2">
          <h2 className="text-base font-semibold text-stone-950">Cadastro de leitor não vinculado</h2>
          <p className="text-sm text-stone-600">
            Esta conta ainda não está vinculada a uma ficha de leitor. Caso você faça parte da equipe, acesse a{" "}
            <Link href="/recepcao" className="text-brand-700 font-medium hover:underline">
              Recepção
            </Link>
            ; caso seja leitor, verifique se as migrações{" "}
            <code className="font-mono text-xs bg-stone-100 px-1 py-0.5 rounded">
              003_conta_leitor.sql
            </code>{" "}
            e{" "}
            <code className="font-mono text-xs bg-stone-100 px-1 py-0.5 rounded">
              004_fluxo_emprestimo.sql
            </code>{" "}
            foram executadas no Supabase.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-white border border-stone-200 rounded-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">Leitor</p>
              <p className="text-base font-semibold text-stone-950 mt-1.5">{leitor.nome}</p>
              <p className="text-xs text-stone-500 mt-1 tabular-nums">
                Nasc.: {formatarDataBR(leitor.data_nascimento)}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Matrícula
              </p>
              <p className="text-xl font-semibold text-stone-950 mt-1.5 tabular-nums">
                {leitor.matricula}
              </p>
              <p className="text-xs text-stone-500 mt-1">Apresente este número na recepção</p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Limite de empréstimos
              </p>
              <p className="text-xl font-semibold text-stone-950 mt-1.5 tabular-nums">
                {totalEmUso} de {REGRAS_NEGOCIO.LIMITE_LIVROS_POR_LEITOR}
              </p>
              <p className="text-xs text-stone-500 mt-1">
                {solicitacoesPendentes.length > 0
                  ? `${emprestimosAbertos.length} retirado(s) · ${solicitacoesPendentes.length} reservado(s)`
                  : "Livros simultâneos em aberto"}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Situação
              </p>
              <p className="text-base font-semibold mt-1.5">
                {temAtraso ? (
                  <span className="text-red-800">Pendência em atraso</span>
                ) : estaSuspenso && leitor.suspenso_ate ? (
                  <span className="text-amber-900">
                    Suspenso até {formatarDataBR(leitor.suspenso_ate)}
                  </span>
                ) : (
                  <span className="text-emerald-900">Regular</span>
                )}
              </p>
              <p className="text-xs text-stone-500 mt-1">
                {temAtraso || estaSuspenso
                  ? "Novos empréstimos temporariamente bloqueados"
                  : "Apto para retirar livros"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              {solicitacoesPendentes.length > 0 && (
                <div className="bg-white border border-stone-200 rounded-md">
                  <div className="px-5 py-4 border-b border-stone-200">
                    <h2 className="text-base font-semibold text-stone-950">
                      Aguardando retirada na biblioteca ({solicitacoesPendentes.length})
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Informe sua matrícula ({leitor.matricula}) na recepção para retirar o exemplar reservado.
                    </p>
                  </div>

                  <ul className="divide-y divide-stone-200">
                    {solicitacoesPendentes.map((emp) => (
                      <li
                        key={emp.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-stone-950">
                              {emp.obra?.titulo || "Obra"}
                            </p>
                            <span className="font-mono text-[11px] text-stone-500">
                              #{emp.id.slice(0, 8).toUpperCase()}
                            </span>
                          </div>
                          <p className="text-xs text-stone-500 mt-0.5">
                            {emp.obra?.autor} · Solicitado em {formatarDataBR(emp.data_emprestimo)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-xs font-medium px-2 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-900">
                            Aguardando retirada
                          </span>
                          <button
                            type="button"
                            disabled={cancelandoId === emp.id}
                            onClick={() => handleCancelarSolicitacao(emp.id)}
                            className="px-2.5 py-1 rounded border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-50 text-xs font-medium text-stone-700"
                          >
                            {cancelandoId === emp.id ? "Cancelando..." : "Cancelar"}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="bg-white border border-stone-200 rounded-md">
                <div className="px-5 py-4 border-b border-stone-200">
                  <h2 className="text-base font-semibold text-stone-950">
                    Meus empréstimos em aberto ({emprestimosAbertos.length})
                  </h2>
                </div>

                {emprestimosAbertos.length === 0 ? (
                  <div className="px-5 py-8 text-center">
                    <p className="text-sm text-stone-600">
                      Você não possui nenhum livro retirado em aberto no momento.
                    </p>
                    <Link
                      href="/"
                      className="inline-block mt-3 text-xs font-medium text-brand-700 hover:underline"
                    >
                      Consultar livros disponíveis no acervo
                    </Link>
                  </div>
                ) : (
                  <ul className="divide-y divide-stone-200">
                    {emprestimosAbertos.map((emp) => {
                      const atrasado = emp.data_limite < hojeStr;
                      return (
                        <li
                          key={emp.id}
                          className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-sm font-semibold text-stone-950">
                              {emp.obra?.titulo || "Obra"}
                            </p>
                            <p className="text-xs text-stone-500 mt-0.5">
                              {emp.obra?.autor} · Retirado em {formatarDataBR(emp.data_emprestimo)}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 text-sm tabular-nums">
                            <span className="text-stone-700">
                              Devolução até{" "}
                              <strong className="font-semibold text-stone-950">
                                {formatarDataBR(emp.data_limite)}
                              </strong>
                            </span>
                            <span
                              className={`text-xs font-medium px-2 py-0.5 rounded border ${
                                atrasado
                                  ? "border-red-200 bg-red-50 text-red-800"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-900"
                              }`}
                            >
                              {atrasado ? "Em atraso" : "No prazo"}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="bg-white border border-stone-200 rounded-md">
                <div className="px-5 py-4 border-b border-stone-200">
                  <h2 className="text-base font-semibold text-stone-950">
                    Histórico de devoluções ({historicoDevolvidos.length})
                  </h2>
                </div>

                {historicoDevolvidos.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-stone-500">
                    Nenhuma devolução registrada ainda.
                  </p>
                ) : (
                  <ul className="divide-y divide-stone-200 text-sm">
                    {historicoDevolvidos.map((emp) => (
                      <li
                        key={emp.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                      >
                        <div>
                          <p className="font-medium text-stone-900">
                            {emp.obra?.titulo || "Obra"}
                          </p>
                          <p className="text-xs text-stone-500">{emp.obra?.autor}</p>
                        </div>
                        <span className="text-xs text-stone-500 tabular-nums">
                          Devolvido em{" "}
                          {emp.data_devolucao ? formatarDataBR(emp.data_devolucao) : "—"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-stone-200 rounded-md p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-stone-950">Dados de contato</h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Usado para enviar lembretes de devolução e avisos de prazo.
                </p>
              </div>

              <div className="text-xs text-stone-600 space-y-1 pb-3 border-b border-stone-200">
                <p>
                  <span className="text-stone-500">Documento:</span>{" "}
                  <strong className="font-medium text-stone-900 tabular-nums">
                    {leitor.documento}
                  </strong>
                </p>
              </div>

              <form onSubmit={handleAtualizarTelefone} className="space-y-3">
                <div>
                  <label
                    htmlFor="tel-conta"
                    className="block text-xs font-medium text-stone-700 mb-1"
                  >
                    Telefone / WhatsApp
                  </label>
                  <input
                    id="tel-conta"
                    type="tel"
                    required
                    value={telefoneEdit}
                    onChange={(e) => setTelefoneEdit(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={salvandoTel}
                  className="w-full px-4 py-2 rounded-md border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-60 text-xs font-medium text-stone-800 transition"
                >
                  {salvandoTel ? "Salvando..." : "Atualizar telefone"}
                </button>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
