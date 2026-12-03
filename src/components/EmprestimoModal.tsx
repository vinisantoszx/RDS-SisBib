"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  calcularDataLimite,
  formatarDataBR,
  REGRAS_NEGOCIO,
  validarClassificacaoEtaria,
  validarSituacaoLeitorParaEmprestimo,
} from "@/lib/regras-negocio";
import { Emprestimo, Leitor, Obra } from "@/types/database";

interface EmprestimoModalProps {
  obra: Obra;
  onFechar: () => void;
  onSolicitado: (obraId: string) => void;
}

export function EmprestimoModal({ obra, onFechar, onSolicitado }: EmprestimoModalProps) {
  const [leitor, setLeitor] = useState<Leitor | null>(null);
  const [emprestimosAtivos, setEmprestimosAtivos] = useState<Emprestimo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [comprovante, setComprovante] = useState<{
    protocolo: string;
    dataLimite: string;
    tituloObra: string;
  } | null>(null);

  useEffect(() => {
    let ativo = true;

    async function carregarElegibilidade() {
      setCarregando(true);
      setErro(null);
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          if (ativo) setErro("Sua sessão expirou. Faça login novamente.");
          return;
        }

        const { data: leitorData, error: leitorErr } = await supabase
          .from("leitores")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (leitorErr) throw leitorErr;

        if (!leitorData) {
          if (ativo) {
            setErro(
              "Ficha de leitor não encontrada para sua conta. Verifique se seu cadastro foi concluído."
            );
          }
          return;
        }

        const { data: empData, error: empErr } = await supabase
          .from("emprestimos")
          .select("*, obra:obras(id, titulo, autor, classificacao_etaria)")
          .eq("leitor_id", leitorData.id)
          .in("status", ["solicitado", "aberto"]);

        if (empErr) throw empErr;

        if (ativo) {
          setLeitor(leitorData as Leitor);
          setEmprestimosAtivos((empData as unknown as Emprestimo[]) ?? []);
        }
      } catch (err) {
        if (ativo) {
          setErro(
            err instanceof Error ? err.message : "Não foi possível verificar seus dados de leitor."
          );
        }
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    carregarElegibilidade();
    return () => {
      ativo = false;
    };
  }, [obra.id]);

  // Pré-validação no cliente para feedback imediato antes de enviar ao banco
  const impedimentos: string[] = [];
  if (leitor) {
    const validacaoLeitor = validarSituacaoLeitorParaEmprestimo(leitor, emprestimosAtivos);
    impedimentos.push(...validacaoLeitor.motivosBloqueio);

    const validacaoIdade = validarClassificacaoEtaria(
      leitor.data_nascimento,
      obra.classificacao_etaria
    );
    if (!validacaoIdade.permitido && validacaoIdade.mensagem) {
      impedimentos.push(validacaoIdade.mensagem);
    }

    if (emprestimosAtivos.some((e) => e.obra_id === obra.id)) {
      impedimentos.push("Você já possui uma solicitação ou empréstimo ativo para esta obra.");
    }
  }

  const dataLimitePrevista = calcularDataLimite();

  async function handleConfirmar() {
    setEnviando(true);
    setErro(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("solicitar_emprestimo_leitor", {
        p_obra_id: obra.id,
      });

      if (error) {
        setErro(error.message);
        return;
      }

      const resultado = Array.isArray(data) ? data[0] : data;
      const empId = String(resultado?.emprestimo_id || "");
      const dataLimite = resultado?.data_limite || dataLimitePrevista;

      setComprovante({
        protocolo: empId ? empId.slice(0, 8).toUpperCase() : "RESERVADO",
        dataLimite,
        tituloObra: resultado?.titulo_obra || obra.titulo,
      });
      onSolicitado(obra.id);
    } catch {
      setErro("Erro de conexão ao registrar solicitação. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-emprestimo-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/40"
    >
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-md shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between gap-3">
          <h2 id="modal-emprestimo-titulo" className="text-base font-semibold text-stone-950">
            {comprovante ? "Solicitação registrada" : "Solicitar empréstimo"}
          </h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar janela"
            className="text-stone-400 hover:text-stone-700 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {comprovante ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-stone-950">
                    Seu exemplar foi reservado na biblioteca.
                  </p>
                  <p className="text-xs text-stone-600 mt-1">
                    Compareça à recepção da Biblioteca Municipal de Choró informando sua matrícula para retirar o livro.
                  </p>
                </div>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-md p-4 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Protocolo</span>
                  <strong className="font-mono font-semibold text-stone-950">
                    #{comprovante.protocolo}
                  </strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Obra</span>
                  <strong className="font-medium text-stone-950 text-right">
                    {comprovante.tituloObra}
                  </strong>
                </div>
                {leitor && (
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-500">Matrícula do leitor</span>
                    <strong className="font-medium text-stone-950 tabular-nums">
                      {leitor.matricula}
                    </strong>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Prazo de empréstimo</span>
                  <strong className="font-medium text-stone-950 tabular-nums">
                    14 dias corridos (prev. {formatarDataBR(comprovante.dataLimite)})
                  </strong>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onFechar}
                  className="px-3.5 py-2 rounded-md border border-stone-300 bg-white hover:bg-stone-50 text-xs font-medium text-stone-700"
                >
                  Continuar no catálogo
                </button>
                <Link
                  href="/leitor"
                  className="px-3.5 py-2 rounded-md bg-brand-700 hover:bg-brand-800 text-white text-xs font-medium"
                >
                  Ir para Minha conta
                </Link>
              </div>
            </div>
          ) : carregando ? (
            <div className="py-8 text-center flex flex-col items-center gap-2 text-stone-500">
              <Loader2 className="w-5 h-5 animate-spin text-brand-700" />
              <p className="text-xs">Verificando disponibilidade e situação cadastral...</p>
            </div>
          ) : (
            <>
              <div className="bg-stone-50 border border-stone-200 rounded-md p-4">
                <p className="text-sm font-semibold text-stone-950">{obra.titulo}</p>
                <p className="text-xs text-stone-600 mt-0.5">{obra.autor}</p>
                <div className="flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-stone-500 mt-2">
                  <span>{obra.categoria}</span>
                  <span>·</span>
                  <span>
                    Classificação:{" "}
                    {obra.classificacao_etaria ? `${obra.classificacao_etaria} anos` : "Livre"}
                  </span>
                  <span>·</span>
                  <span className="tabular-nums">
                    {obra.quantidade_disponivel} disponível(is)
                  </span>
                </div>
              </div>

              {leitor && (
                <div className="text-xs text-stone-700 space-y-1.5 border border-stone-200 rounded-md p-3.5">
                  <div className="flex justify-between">
                    <span className="text-stone-500">Leitor</span>
                    <span className="font-medium text-stone-900">{leitor.nome}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Matrícula</span>
                    <span className="font-medium text-stone-900 tabular-nums">
                      {leitor.matricula}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Limite em uso</span>
                    <span className="font-medium text-stone-900 tabular-nums">
                      {emprestimosAtivos.length} de {REGRAS_NEGOCIO.LIMITE_LIVROS_POR_LEITOR} livros
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Devolução prevista</span>
                    <span className="font-medium text-stone-900 tabular-nums">
                      {formatarDataBR(dataLimitePrevista)} (14 dias)
                    </span>
                  </div>
                </div>
              )}

              {(erro || impedimentos.length > 0) && (
                <div
                  role="alert"
                  className="bg-white border border-stone-200 border-l-4 border-l-red-700 rounded-md p-3 text-xs text-stone-800 space-y-1"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      {erro && <p>{erro}</p>}
                      {impedimentos.map((m, i) => (
                        <p key={i}>{m}</p>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-stone-500">
                Ao confirmar, o exemplar fica reservado para você retirar na recepção. O prazo de 14 dias corridos passa a contar na entrega do livro.
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onFechar}
                  className="px-3.5 py-2 rounded-md border border-stone-300 bg-white hover:bg-stone-50 text-xs font-medium text-stone-700"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={enviando || !leitor || impedimentos.length > 0 || obra.quantidade_disponivel <= 0}
                  onClick={handleConfirmar}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white text-xs font-medium transition"
                >
                  {enviando && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirmar solicitação</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
