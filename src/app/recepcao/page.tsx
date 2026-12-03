"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Wifi,
  WifiOff,
  Loader2,
  Pencil,
  X,
  Search,
  RefreshCw,
  Send,
  ExternalLink,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  calcularDataLimite,
  calcularIdade,
  calcularSuspensaoDevolucao,
  formatarDataBR,
  REGRAS_NEGOCIO,
  validarClassificacaoEtaria,
  validarSituacaoLeitorParaEmprestimo,
} from "@/lib/regras-negocio";
import {
  gerarLinkWhatsApp,
  identificarAvisosElegiveis,
  AvisoElegivel,
} from "@/lib/notificacoes";
import { Leitor, Obra, Emprestimo, Notificacao } from "@/types/database";
import { Pagination } from "@/components/Pagination";

type OperacaoOffline =
  | {
      tipo: "emprestimo";
      tempId: string;
      leitor_id: string;
      obra_id: string;
      codigo_exemplar: string | null;
      data_emprestimo: string;
      data_limite: string;
    }
  | {
      tipo: "devolucao";
      emprestimo_id: string;
      obra_id: string;
      leitor_id: string;
      data_devolucao: string;
      suspenso_ate: string | null;
    };

type FiltroStatusObra = "todos" | "disponivel" | "indisponivel";
type FiltroStatusEmprestimo = "todos" | "no_prazo" | "atrasado";

const STORAGE_QUEUE_KEY = "sisbib_offline_queue_v1";
const STORAGE_CACHE_KEY = "sisbib_offline_cache_v1";
const ITENS_POR_PAGINA = 10;

export default function RecepcaoPage() {
  const [aba, setAba] = useState<"emprestimo" | "leitores" | "acervo" | "avisos">("emprestimo");
  const [leitores, setLeitores] = useState<Leitor[]>([]);
  const [obras, setObras] = useState<Obra[]>([]);
  const [emprestimos, setEmprestimos] = useState<Emprestimo[]>([]);
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [tabelaNotifDisponivel, setTabelaNotifDisponivel] = useState(true);

  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [processandoAvisos, setProcessandoAvisos] = useState(false);
  const [operadorId, setOperadorId] = useState<string | null>(null);

  const [modoOffline, setModoOffline] = useState(false);
  const [filaOffline, setFilaOffline] = useState<OperacaoOffline[]>([]);
  const [sincronizando, setSincronizando] = useState(false);

  const [mensagemFeedback, setMensagemFeedback] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  // Empréstimo e devolução rápida por código de barras
  const [buscaLeitorInput, setBuscaLeitorInput] = useState("");
  const [buscaObraInput, setBuscaObraInput] = useState("");
  const [codigoExemplarInput, setCodigoExemplarInput] = useState("");
  const [codigoDevolucaoInput, setCodigoDevolucaoInput] = useState("");
  const [leitorHistoricoId, setLeitorHistoricoId] = useState<string | null>(null);

  // Filtros e paginação
  const [filtroEmprestimoStatus, setFiltroEmprestimoStatus] =
    useState<FiltroStatusEmprestimo>("todos");
  const [paginaEmprestimos, setPaginaEmprestimos] = useState(1);

  const [filtroLeitores, setFiltroLeitores] = useState("");
  const [paginaLeitores, setPaginaLeitores] = useState(1);

  const [filtroAcervo, setFiltroAcervo] = useState("");
  const [filtroAcervoStatus, setFiltroAcervoStatus] = useState<FiltroStatusObra>("todos");
  const [paginaAcervo, setPaginaAcervo] = useState(1);

  const [novoLeitor, setNovoLeitor] = useState({
    nome: "",
    matricula: "",
    documento: "",
    data_nascimento: "",
    telefone: "",
  });

  const [obraEditandoId, setObraEditandoId] = useState<string | null>(null);
  const [formObra, setFormObra] = useState({
    titulo: "",
    autor: "",
    categoria: "",
    codigo_barras: "",
    classificacao_etaria: "",
    quantidade_total: "1",
  });

  const salvarCacheLocal = useCallback(
    (dados: { leitores: Leitor[]; obras: Obra[]; emprestimos: Emprestimo[] }) => {
      try {
        localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(dados));
      } catch {
        // Ignora erro de quota
      }
    },
    []
  );

  const carregarDados = useCallback(async () => {
    setCarregando(true);
    try {
      const supabase = createClient();
      const [userRes, leitoresRes, obrasRes, emprestimosRes, notifRes] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from("leitores").select("*").order("nome", { ascending: true }),
        supabase.from("obras").select("*").order("titulo", { ascending: true }),
        supabase
          .from("emprestimos")
          .select(
            "*, leitor:leitores(id, nome, matricula, telefone), obra:obras(id, titulo, autor, classificacao_etaria)"
          )
          .order("data_emprestimo", { ascending: false }),
        supabase
          .from("notificacoes")
          .select("*")
          .order("criado_em", { ascending: false })
          .limit(50),
      ]);

      setOperadorId(userRes.data.user?.id ?? null);

      if (leitoresRes.error) throw leitoresRes.error;
      if (obrasRes.error) throw obrasRes.error;
      if (emprestimosRes.error) throw emprestimosRes.error;

      const leitoresData = (leitoresRes.data as Leitor[]) ?? [];
      const obrasData = (obrasRes.data as Obra[]) ?? [];
      const emprestimosData = (emprestimosRes.data as unknown as Emprestimo[]) ?? [];

      setLeitores(leitoresData);
      setObras(obrasData);
      setEmprestimos(emprestimosData);
      salvarCacheLocal({ leitores: leitoresData, obras: obrasData, emprestimos: emprestimosData });

      if (notifRes.error) {
        setTabelaNotifDisponivel(false);
        setNotificacoes([]);
      } else {
        setTabelaNotifDisponivel(true);
        setNotificacoes((notifRes.data as Notificacao[]) ?? []);
      }
    } catch (err) {
      // Fallback automático para o cache local em caso de queda de internet
      try {
        const cachedRaw = localStorage.getItem(STORAGE_CACHE_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as {
            leitores: Leitor[];
            obras: Obra[];
            emprestimos: Emprestimo[];
          };
          setLeitores(cached.leitores ?? []);
          setObras(cached.obras ?? []);
          setEmprestimos(cached.emprestimos ?? []);
          setModoOffline(true);
          setMensagemFeedback({
            tipo: "erro",
            texto:
              "Sem conexão com o servidor. Dados carregados do cache local em modo offline; novos registros serão sincronizados ao reconectar.",
          });
          return;
        }
      } catch {
        // Ignora erro ao ler cache
      }

      const msg = err instanceof Error ? err.message : "Erro ao carregar dados.";
      setMensagemFeedback({
        tipo: "erro",
        texto: `Não foi possível atualizar os dados: ${msg}`,
      });
    } finally {
      setCarregando(false);
    }
  }, [salvarCacheLocal]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_QUEUE_KEY);
      if (saved) {
        setFilaOffline(JSON.parse(saved) as OperacaoOffline[]);
      }
    } catch {
      // Ignora erro de localStorage indisponível
    }

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const obraParam = params.get("obra");
      if (obraParam) {
        setBuscaObraInput(obraParam);
      }

      setModoOffline(!navigator.onLine);
      const handleOnline = () => setModoOffline(false);
      const handleOffline = () => setModoOffline(true);
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      };
    }
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  // Resetar páginas ao alterar filtros
  useEffect(() => {
    setPaginaEmprestimos(1);
  }, [filtroEmprestimoStatus]);

  useEffect(() => {
    setPaginaLeitores(1);
  }, [filtroLeitores]);

  useEffect(() => {
    setPaginaAcervo(1);
  }, [filtroAcervo, filtroAcervoStatus]);

  function atualizarFilaOffline(novaFila: OperacaoOffline[]) {
    setFilaOffline(novaFila);
    try {
      localStorage.setItem(STORAGE_QUEUE_KEY, JSON.stringify(novaFila));
    } catch {
      // Ignora erro de quota
    }
  }

  const sincronizarFilaOffline = useCallback(async () => {
    if (filaOffline.length === 0 || sincronizando) return;
    setSincronizando(true);

    try {
      const supabase = createClient();
      let processadas = 0;
      const restantes: OperacaoOffline[] = [];

      for (const op of filaOffline) {
        try {
          if (op.tipo === "emprestimo") {
            const { error: empErr } = await supabase.from("emprestimos").insert({
              leitor_id: op.leitor_id,
              obra_id: op.obra_id,
              codigo_exemplar: op.codigo_exemplar,
              data_emprestimo: op.data_emprestimo,
              data_limite: op.data_limite,
              status: "aberto",
              operador_id: operadorId,
            });
            if (empErr) throw empErr;

            const { data: obraAtual } = await supabase
              .from("obras")
              .select("quantidade_disponivel")
              .eq("id", op.obra_id)
              .single();

            if (obraAtual && obraAtual.quantidade_disponivel > 0) {
              await supabase
                .from("obras")
                .update({
                  quantidade_disponivel: obraAtual.quantidade_disponivel - 1,
                  atualizado_em: new Date().toISOString(),
                })
                .eq("id", op.obra_id);
            }
          } else if (op.tipo === "devolucao") {
            const { error: devErr } = await supabase
              .from("emprestimos")
              .update({
                status: "devolvido",
                data_devolucao: op.data_devolucao,
              })
              .eq("id", op.emprestimo_id);
            if (devErr) throw devErr;

            const { data: obraAtual } = await supabase
              .from("obras")
              .select("quantidade_disponivel, quantidade_total")
              .eq("id", op.obra_id)
              .single();

            if (obraAtual) {
              const novaDisp = Math.min(
                obraAtual.quantidade_total,
                obraAtual.quantidade_disponivel + 1
              );
              await supabase
                .from("obras")
                .update({
                  quantidade_disponivel: novaDisp,
                  atualizado_em: new Date().toISOString(),
                })
                .eq("id", op.obra_id);
            }

            if (op.suspenso_ate) {
              await supabase
                .from("leitores")
                .update({
                  suspenso_ate: op.suspenso_ate,
                  atualizado_em: new Date().toISOString(),
                })
                .eq("id", op.leitor_id);
            }
          }
          processadas++;
        } catch {
          restantes.push(op);
        }
      }

      atualizarFilaOffline(restantes);
      await carregarDados();

      if (processadas > 0) {
        setMensagemFeedback({
          tipo: "sucesso",
          texto: `Sincronização concluída: ${processadas} registro(s) feitos offline foram enviados ao sistema.`,
        });
      }
    } finally {
      setSincronizando(false);
    }
  }, [filaOffline, sincronizando, operadorId, carregarDados]);

  useEffect(() => {
    if (!modoOffline && filaOffline.length > 0 && !sincronizando) {
      sincronizarFilaOffline();
    }
  }, [modoOffline, filaOffline.length, sincronizando, sincronizarFilaOffline]);

  async function handleRegistrarEmprestimo(e: React.FormEvent) {
    e.preventDefault();
    setMensagemFeedback(null);

    const termoLeitor = buscaLeitorInput.trim().toLowerCase();
    const leitor = leitores.find(
      (l) =>
        l.matricula.toLowerCase() === termoLeitor ||
        l.documento.toLowerCase() === termoLeitor ||
        l.nome.toLowerCase().includes(termoLeitor)
    );

    if (!leitor) {
      setMensagemFeedback({
        tipo: "erro",
        texto: "Nenhum leitor encontrado para a matrícula, documento ou nome informado.",
      });
      return;
    }

    const emprestimosAbertosLeitor = emprestimos.filter(
      (emp) =>
        emp.leitor_id === leitor.id &&
        (emp.status === "aberto" || emp.status === "solicitado")
    );

    const validacaoLeitor = validarSituacaoLeitorParaEmprestimo(leitor, emprestimosAbertosLeitor);
    if (!validacaoLeitor.apto) {
      setMensagemFeedback({
        tipo: "erro",
        texto: validacaoLeitor.motivosBloqueio.join(" "),
      });
      return;
    }

    const termoObra = buscaObraInput.trim().toLowerCase();
    const obra = obras.find(
      (o) =>
        (o.codigo_barras && o.codigo_barras.toLowerCase() === termoObra) ||
        o.titulo.toLowerCase().includes(termoObra)
    );

    if (!obra) {
      setMensagemFeedback({
        tipo: "erro",
        texto: "Obra ou código de barras não encontrado no acervo.",
      });
      return;
    }

    if (obra.quantidade_disponivel <= 0) {
      setMensagemFeedback({
        tipo: "erro",
        texto: `A obra "${obra.titulo}" não possui exemplares disponíveis no momento.`,
      });
      return;
    }

    // Exclusividade de exemplar físico específico quando um tombo individual é informado
    const tomboInformado = codigoExemplarInput.trim();
    if (tomboInformado) {
      const exemplarEmUso = emprestimos.find(
        (emp) =>
          emp.status === "aberto" &&
          emp.codigo_exemplar &&
          emp.codigo_exemplar.toLowerCase() === tomboInformado.toLowerCase()
      );
      if (exemplarEmUso) {
        setMensagemFeedback({
          tipo: "erro",
          texto: `O exemplar "${tomboInformado}" já está emprestado para ${exemplarEmUso.leitor?.nome || "outro leitor"} e só pode ter um empréstimo ativo por vez.`,
        });
        return;
      }
    }

    const validacaoIdade = validarClassificacaoEtaria(
      leitor.data_nascimento,
      obra.classificacao_etaria
    );
    if (!validacaoIdade.permitido) {
      setMensagemFeedback({
        tipo: "erro",
        texto: validacaoIdade.mensagem || "Idade incompatível com a classificação da obra.",
      });
      return;
    }

    const agoraISO = new Date().toISOString();
    const dataLimite = calcularDataLimite();
    const codigoFinal = tomboInformado || obra.codigo_barras;

    if (modoOffline) {
      const tempId = `offline-${Date.now()}`;
      const novoEmpLocal: Emprestimo = {
        id: tempId,
        leitor_id: leitor.id,
        obra_id: obra.id,
        codigo_exemplar: codigoFinal,
        data_emprestimo: agoraISO,
        data_limite: dataLimite,
        data_devolucao: null,
        status: "aberto",
        operador_id: operadorId,
        criado_em: agoraISO,
        leitor: {
          id: leitor.id,
          nome: leitor.nome,
          matricula: leitor.matricula,
          telefone: leitor.telefone,
        },
        obra: {
          id: obra.id,
          titulo: obra.titulo,
          autor: obra.autor,
          classificacao_etaria: obra.classificacao_etaria,
        },
      };

      const novosEmprestimos = [novoEmpLocal, ...emprestimos];
      const novasObras = obras.map((o) =>
        o.id === obra.id ? { ...o, quantidade_disponivel: o.quantidade_disponivel - 1 } : o
      );

      setEmprestimos(novosEmprestimos);
      setObras(novasObras);
      salvarCacheLocal({ leitores, obras: novasObras, emprestimos: novosEmprestimos });

      atualizarFilaOffline([
        ...filaOffline,
        {
          tipo: "emprestimo",
          tempId,
          leitor_id: leitor.id,
          obra_id: obra.id,
          codigo_exemplar: codigoFinal,
          data_emprestimo: agoraISO,
          data_limite: dataLimite,
        },
      ]);

      setBuscaLeitorInput("");
      setBuscaObraInput("");
      setCodigoExemplarInput("");
      setMensagemFeedback({
        tipo: "sucesso",
        texto: `Empréstimo salvo em modo offline: "${obra.titulo}" para ${leitor.nome}. Devolução até ${formatarDataBR(dataLimite)}. Será sincronizado assim que a conexão retornar.`,
      });
      return;
    }

    setSalvando(true);
    try {
      const supabase = createClient();
      const { data: inserido, error: empError } = await supabase
        .from("emprestimos")
        .insert({
          leitor_id: leitor.id,
          obra_id: obra.id,
          codigo_exemplar: codigoFinal,
          data_emprestimo: agoraISO,
          data_limite: dataLimite,
          status: "aberto",
          operador_id: operadorId,
        })
        .select(
          "*, leitor:leitores(id, nome, matricula, telefone), obra:obras(id, titulo, autor, classificacao_etaria)"
        )
        .single();

      if (empError) throw empError;

      const { error: obraError } = await supabase
        .from("obras")
        .update({
          quantidade_disponivel: obra.quantidade_disponivel - 1,
          atualizado_em: agoraISO,
        })
        .eq("id", obra.id);

      if (obraError) throw obraError;

      const novosEmprestimos = [inserido as unknown as Emprestimo, ...emprestimos];
      const novasObras = obras.map((o) =>
        o.id === obra.id ? { ...o, quantidade_disponivel: o.quantidade_disponivel - 1 } : o
      );

      setEmprestimos(novosEmprestimos);
      setObras(novasObras);
      salvarCacheLocal({ leitores, obras: novasObras, emprestimos: novosEmprestimos });

      setBuscaLeitorInput("");
      setBuscaObraInput("");
      setCodigoExemplarInput("");
      setMensagemFeedback({
        tipo: "sucesso",
        texto: `Empréstimo registrado: "${obra.titulo}" para ${leitor.nome}. Data limite de devolução: ${formatarDataBR(dataLimite)}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro inesperado.";
      setMensagemFeedback({
        tipo: "erro",
        texto: `Falha ao registrar empréstimo: ${msg}`,
      });
    } finally {
      setSalvando(false);
    }
  }

  async function handleRegistrarDevolucao(emprestimoId: string) {
    setMensagemFeedback(null);
    const emp = emprestimos.find((e) => e.id === emprestimoId && e.status === "aberto");
    if (!emp) {
      setMensagemFeedback({
        tipo: "erro",
        texto: "Não há empréstimo em aberto correspondente para registrar devolução.",
      });
      return;
    }

    const agoraISO = new Date().toISOString();
    const { diasAtraso, suspensoAte } = calcularSuspensaoDevolucao(emp.data_limite);
    const obraAtual = obras.find((o) => o.id === emp.obra_id);
    const novaDisp = obraAtual
      ? Math.min(obraAtual.quantidade_total, obraAtual.quantidade_disponivel + 1)
      : 1;

    if (modoOffline) {
      const novosEmprestimos = emprestimos.map((e) =>
        e.id === emprestimoId
          ? { ...e, status: "devolvido" as const, data_devolucao: agoraISO }
          : e
      );
      const novasObras = obras.map((o) =>
        o.id === emp.obra_id ? { ...o, quantidade_disponivel: novaDisp } : o
      );
      const novosLeitores =
        diasAtraso > 0 && suspensoAte
          ? leitores.map((l) => (l.id === emp.leitor_id ? { ...l, suspenso_ate: suspensoAte } : l))
          : leitores;

      setEmprestimos(novosEmprestimos);
      setObras(novasObras);
      setLeitores(novosLeitores);
      salvarCacheLocal({ leitores: novosLeitores, obras: novasObras, emprestimos: novosEmprestimos });

      atualizarFilaOffline([
        ...filaOffline,
        {
          tipo: "devolucao",
          emprestimo_id: emprestimoId,
          obra_id: emp.obra_id,
          leitor_id: emp.leitor_id,
          data_devolucao: agoraISO,
          suspenso_ate: diasAtraso > 0 ? suspensoAte : null,
        },
      ]);

      setMensagemFeedback({
        tipo: "sucesso",
        texto:
          "Devolução salva em modo offline. Os dados serão sincronizados ao restabelecer a conexão.",
      });
      return;
    }

    setSalvando(true);
    try {
      const supabase = createClient();
      const { error: devErr } = await supabase
        .from("emprestimos")
        .update({
          status: "devolvido",
          data_devolucao: agoraISO,
        })
        .eq("id", emprestimoId);

      if (devErr) throw devErr;

      const { error: obraErr } = await supabase
        .from("obras")
        .update({
          quantidade_disponivel: novaDisp,
          atualizado_em: agoraISO,
        })
        .eq("id", emp.obra_id);

      if (obraErr) throw obraErr;

      if (diasAtraso > 0 && suspensoAte) {
        const { error: leitorErr } = await supabase
          .from("leitores")
          .update({
            suspenso_ate: suspensoAte,
            atualizado_em: agoraISO,
          })
          .eq("id", emp.leitor_id);

        if (leitorErr) throw leitorErr;
      }

      const novosEmprestimos = emprestimos.map((e) =>
        e.id === emprestimoId
          ? { ...e, status: "devolvido" as const, data_devolucao: agoraISO }
          : e
      );
      const novasObras = obras.map((o) =>
        o.id === emp.obra_id ? { ...o, quantidade_disponivel: novaDisp } : o
      );
      const novosLeitores =
        diasAtraso > 0 && suspensoAte
          ? leitores.map((l) => (l.id === emp.leitor_id ? { ...l, suspenso_ate: suspensoAte } : l))
          : leitores;

      setEmprestimos(novosEmprestimos);
      setObras(novasObras);
      setLeitores(novosLeitores);
      salvarCacheLocal({ leitores: novosLeitores, obras: novasObras, emprestimos: novosEmprestimos });

      setMensagemFeedback({
        tipo: "sucesso",
        texto:
          diasAtraso > 0 && suspensoAte
            ? `Devolução registrada com ${diasAtraso} dia(s) de atraso. Leitor suspenso para novos empréstimos até ${formatarDataBR(suspensoAte)}.`
            : `Devolução de "${emp.obra?.titulo}" registrada no prazo. Estoque atualizado.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro inesperado.";
      setMensagemFeedback({
        tipo: "erro",
        texto: `Falha ao registrar devolução: ${msg}`,
      });
    } finally {
      setSalvando(false);
    }
  }

  async function handleDevolucaoPorCodigo(e: React.FormEvent) {
    e.preventDefault();
    const codigo = codigoDevolucaoInput.trim().toLowerCase();
    if (!codigo) return;

    const emprestimoCorrespondente = emprestimos.find(
      (emp) =>
        emp.status === "aberto" &&
        ((emp.codigo_exemplar && emp.codigo_exemplar.toLowerCase() === codigo) ||
          (emp.obra?.titulo && emp.obra.titulo.toLowerCase() === codigo))
    );

    if (!emprestimoCorrespondente) {
      setMensagemFeedback({
        tipo: "erro",
        texto: `Nenhum empréstimo em aberto encontrado para o código "${codigoDevolucaoInput.trim()}".`,
      });
      return;
    }

    setCodigoDevolucaoInput("");
    await handleRegistrarDevolucao(emprestimoCorrespondente.id);
  }

  async function handleConfirmarEntrega(emprestimoId: string) {
    setMensagemFeedback(null);
    const emp = emprestimos.find((e) => e.id === emprestimoId && e.status === "solicitado");
    if (!emp) return;

    const agoraISO = new Date().toISOString();
    const novaDataLimite = calcularDataLimite();

    setSalvando(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("emprestimos")
        .update({
          status: "aberto",
          data_emprestimo: agoraISO,
          data_limite: novaDataLimite,
          operador_id: operadorId,
        })
        .eq("id", emprestimoId);

      if (error) throw error;

      const novosEmprestimos = emprestimos.map((e) =>
        e.id === emprestimoId
          ? {
              ...e,
              status: "aberto" as const,
              data_emprestimo: agoraISO,
              data_limite: novaDataLimite,
              operador_id: operadorId,
            }
          : e
      );
      setEmprestimos(novosEmprestimos);
      salvarCacheLocal({ leitores, obras, emprestimos: novosEmprestimos });
      setMensagemFeedback({
        tipo: "sucesso",
        texto: `Entrega confirmada: "${emp.obra?.titulo}" entregue a ${emp.leitor?.nome}. Devolução até ${formatarDataBR(novaDataLimite)}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao confirmar entrega.";
      setMensagemFeedback({ tipo: "erro", texto: msg });
    } finally {
      setSalvando(false);
    }
  }

  async function handleCancelarSolicitacaoRecepcao(emprestimoId: string) {
    setMensagemFeedback(null);
    const emp = emprestimos.find((e) => e.id === emprestimoId && e.status === "solicitado");
    if (!emp) return;

    const agoraISO = new Date().toISOString();
    const obraAtual = obras.find((o) => o.id === emp.obra_id);
    const novaDisp = obraAtual
      ? Math.min(obraAtual.quantidade_total, obraAtual.quantidade_disponivel + 1)
      : 1;

    setSalvando(true);
    try {
      const supabase = createClient();
      const { error: empErr } = await supabase
        .from("emprestimos")
        .update({ status: "cancelado" })
        .eq("id", emprestimoId);

      if (empErr) throw empErr;

      const { error: obraErr } = await supabase
        .from("obras")
        .update({ quantidade_disponivel: novaDisp, atualizado_em: agoraISO })
        .eq("id", emp.obra_id);

      if (obraErr) throw obraErr;

      const novosEmprestimos = emprestimos.map((e) =>
        e.id === emprestimoId ? { ...e, status: "cancelado" as const } : e
      );
      const novasObras = obras.map((o) =>
        o.id === emp.obra_id ? { ...o, quantidade_disponivel: novaDisp } : o
      );

      setEmprestimos(novosEmprestimos);
      setObras(novasObras);
      salvarCacheLocal({ leitores, obras: novasObras, emprestimos: novosEmprestimos });
      setMensagemFeedback({
        tipo: "sucesso",
        texto: `Solicitação de "${emp.obra?.titulo}" cancelada e exemplar devolvido ao estoque.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao cancelar solicitação.";
      setMensagemFeedback({ tipo: "erro", texto: msg });
    } finally {
      setSalvando(false);
    }
  }

  async function handleCadastrarLeitor(e: React.FormEvent) {
    e.preventDefault();
    setMensagemFeedback(null);

    const { nome, matricula, documento, data_nascimento, telefone } = novoLeitor;
    if (
      !nome.trim() ||
      !matricula.trim() ||
      !documento.trim() ||
      !data_nascimento ||
      !telefone.trim()
    ) {
      setMensagemFeedback({
        tipo: "erro",
        texto:
          "Preencha todos os campos obrigatórios: nome, matrícula, documento, data de nascimento e telefone.",
      });
      return;
    }

    setSalvando(true);
    try {
      const supabase = createClient();
      const { data: criado, error } = await supabase
        .from("leitores")
        .insert({
          nome: nome.trim(),
          matricula: matricula.trim(),
          documento: documento.trim(),
          data_nascimento,
          telefone: telefone.trim(),
        })
        .select("*")
        .single();

      if (error) {
        if (error.code === "23505") {
          setMensagemFeedback({
            tipo: "erro",
            texto:
              "Já existe um leitor cadastrado com esta matrícula ou documento de identificação.",
          });
          return;
        }
        throw error;
      }

      const novosLeitores = [criado as Leitor, ...leitores];
      setLeitores(novosLeitores);
      salvarCacheLocal({ leitores: novosLeitores, obras, emprestimos });
      setNovoLeitor({
        nome: "",
        matricula: "",
        documento: "",
        data_nascimento: "",
        telefone: "",
      });
      setMensagemFeedback({
        tipo: "sucesso",
        texto: `Leitor "${criado.nome}" (matrícula ${criado.matricula}) cadastrado com sucesso.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro inesperado.";
      setMensagemFeedback({
        tipo: "erro",
        texto: `Erro ao cadastrar leitor: ${msg}`,
      });
    } finally {
      setSalvando(false);
    }
  }

  function iniciarEdicaoObra(obra: Obra) {
    setObraEditandoId(obra.id);
    setFormObra({
      titulo: obra.titulo,
      autor: obra.autor,
      categoria: obra.categoria,
      codigo_barras: obra.codigo_barras || "",
      classificacao_etaria:
        obra.classificacao_etaria !== null ? String(obra.classificacao_etaria) : "",
      quantidade_total: String(obra.quantidade_total),
    });
    setMensagemFeedback(null);
  }

  function cancelarEdicaoObra() {
    setObraEditandoId(null);
    setFormObra({
      titulo: "",
      autor: "",
      categoria: "",
      codigo_barras: "",
      classificacao_etaria: "",
      quantidade_total: "1",
    });
  }

  async function handleSalvarObra(e: React.FormEvent) {
    e.preventDefault();
    setMensagemFeedback(null);

    const qtd = parseInt(formObra.quantidade_total, 10);
    if (isNaN(qtd) || qtd <= 0) {
      setMensagemFeedback({
        tipo: "erro",
        texto: "A quantidade de exemplares deve ser maior que zero.",
      });
      return;
    }

    const classif =
      formObra.classificacao_etaria.trim() === ""
        ? null
        : parseInt(formObra.classificacao_etaria, 10);

    setSalvando(true);
    try {
      const supabase = createClient();

      if (obraEditandoId) {
        const obraOriginal = obras.find((o) => o.id === obraEditandoId);
        if (!obraOriginal) return;

        const emprestadosAtualmente =
          obraOriginal.quantidade_total - obraOriginal.quantidade_disponivel;

        if (qtd < emprestadosAtualmente) {
          setMensagemFeedback({
            tipo: "erro",
            texto: `Não é possível reduzir a quantidade total para ${qtd}, pois há ${emprestadosAtualmente} exemplar(es) emprestado(s) no momento.`,
          });
          return;
        }

        const novaDisponivel = qtd - emprestadosAtualmente;

        const { data: atualizada, error } = await supabase
          .from("obras")
          .update({
            titulo: formObra.titulo.trim(),
            autor: formObra.autor.trim(),
            categoria: formObra.categoria.trim(),
            codigo_barras: formObra.codigo_barras.trim() || null,
            classificacao_etaria: classif,
            quantidade_total: qtd,
            quantidade_disponivel: novaDisponivel,
            atualizado_em: new Date().toISOString(),
          })
          .eq("id", obraEditandoId)
          .select("*")
          .single();

        if (error) {
          if (error.code === "23505") {
            setMensagemFeedback({
              tipo: "erro",
              texto: "Já existe outra obra cadastrada com este código de barras.",
            });
            return;
          }
          throw error;
        }

        const novasObras = obras.map((o) =>
          o.id === obraEditandoId ? (atualizada as Obra) : o
        );
        setObras(novasObras);
        salvarCacheLocal({ leitores, obras: novasObras, emprestimos });
        cancelarEdicaoObra();
        setMensagemFeedback({
          tipo: "sucesso",
          texto: `Dados de "${atualizada.titulo}" atualizados com sucesso.`,
        });
      } else {
        const { data: criada, error } = await supabase
          .from("obras")
          .insert({
            titulo: formObra.titulo.trim(),
            autor: formObra.autor.trim(),
            categoria: formObra.categoria.trim(),
            codigo_barras: formObra.codigo_barras.trim() || null,
            classificacao_etaria: classif,
            quantidade_total: qtd,
            quantidade_disponivel: qtd,
          })
          .select("*")
          .single();

        if (error) {
          if (error.code === "23505") {
            setMensagemFeedback({
              tipo: "erro",
              texto: "Já existe uma obra cadastrada com este código de barras.",
            });
            return;
          }
          throw error;
        }

        const novasObras = [criada as Obra, ...obras];
        setObras(novasObras);
        salvarCacheLocal({ leitores, obras: novasObras, emprestimos });
        cancelarEdicaoObra();
        setMensagemFeedback({
          tipo: "sucesso",
          texto: `Obra "${criada.titulo}" catalogada com ${qtd} exemplar(es).`,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro inesperado.";
      setMensagemFeedback({
        tipo: "erro",
        texto: `Erro ao salvar obra: ${msg}`,
      });
    } finally {
      setSalvando(false);
    }
  }

  async function handleProcessarAvisosDoDia() {
    setProcessandoAvisos(true);
    setMensagemFeedback(null);
    try {
      const resp = await fetch("/api/notificacoes/processar", { method: "POST" });
      const data = await resp.json();
      if (!resp.ok) {
        setMensagemFeedback({
          tipo: "erro",
          texto: data.error || "Não foi possível processar os avisos.",
        });
        return;
      }

      setMensagemFeedback({
        tipo: "sucesso",
        texto: data.mensagem || "Avisos processados com sucesso.",
      });
      await carregarDados();
    } catch {
      setMensagemFeedback({
        tipo: "erro",
        texto: "Erro de comunicação ao processar os avisos.",
      });
    } finally {
      setProcessandoAvisos(false);
    }
  }

  async function handleRegistrarEnvioManual(aviso: AvisoElegivel) {
    setSalvando(true);
    setMensagemFeedback(null);
    try {
      const supabase = createClient();
      const { data: criada, error } = await supabase
        .from("notificacoes")
        .upsert(
          {
            emprestimo_id: aviso.emprestimo.id,
            leitor_id: aviso.emprestimo.leitor_id,
            tipo: aviso.tipo,
            telefone_destino: aviso.telefone,
            mensagem: aviso.mensagem,
            canal: "whatsapp",
            status: "enviada",
            enviada_em: new Date().toISOString(),
          },
          { onConflict: "emprestimo_id,tipo" }
        )
        .select("*")
        .single();

      if (error) throw error;

      setNotificacoes((prev) => [
        criada as Notificacao,
        ...prev.filter((n) => n.id !== (criada as Notificacao).id),
      ]);
      setMensagemFeedback({
        tipo: "sucesso",
        texto: `Aviso registrado como enviado para ${aviso.emprestimo.leitor?.nome || "leitor"}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao registrar envio.";
      setMensagemFeedback({
        tipo: "erro",
        texto: `Não foi possível registrar o envio: ${msg}`,
      });
    } finally {
      setSalvando(false);
    }
  }

  const hojeStr = new Date().toISOString().split("T")[0];

  // Solicitações online aguardando retirada e empréstimos em aberto
  const solicitacoesAguardando = useMemo(
    () => emprestimos.filter((e) => e.status === "solicitado"),
    [emprestimos]
  );

  const emprestimosAbertos = useMemo(
    () => emprestimos.filter((e) => e.status === "aberto"),
    [emprestimos]
  );

  // Pré-validação em tempo real no balcão (leitor + obra)
  const leitorPreview = useMemo(() => {
    const termo = buscaLeitorInput.trim().toLowerCase();
    if (!termo) return null;
    return (
      leitores.find(
        (l) =>
          l.matricula.toLowerCase() === termo ||
          l.documento.toLowerCase() === termo ||
          l.nome.toLowerCase() === termo
      ) ||
      (termo.length >= 3
        ? leitores.find((l) => l.nome.toLowerCase().includes(termo))
        : null) ||
      null
    );
  }, [buscaLeitorInput, leitores]);

  const validacaoLeitorPreview = useMemo(() => {
    if (!leitorPreview) return null;
    const ativosDoLeitor = emprestimos.filter(
      (e) =>
        e.leitor_id === leitorPreview.id &&
        (e.status === "aberto" || e.status === "solicitado")
    );
    return {
      ...validarSituacaoLeitorParaEmprestimo(leitorPreview, ativosDoLeitor),
      ativosCount: ativosDoLeitor.length,
      idade: calcularIdade(leitorPreview.data_nascimento),
    };
  }, [leitorPreview, emprestimos]);

  const obraPreview = useMemo(() => {
    const termo = buscaObraInput.trim().toLowerCase();
    if (!termo) return null;
    return (
      obras.find(
        (o) =>
          (o.codigo_barras && o.codigo_barras.toLowerCase() === termo) ||
          o.titulo.toLowerCase() === termo
      ) ||
      (termo.length >= 3
        ? obras.find((o) => o.titulo.toLowerCase().includes(termo))
        : null) ||
      null
    );
  }, [buscaObraInput, obras]);

  const validacaoIdadePreview = useMemo(() => {
    if (!leitorPreview || !obraPreview) return null;
    return validarClassificacaoEtaria(
      leitorPreview.data_nascimento,
      obraPreview.classificacao_etaria
    );
  }, [leitorPreview, obraPreview]);

  const emprestimosFiltrados = useMemo(() => {
    return emprestimosAbertos.filter((emp) => {
      const atrasado = emp.data_limite < hojeStr;
      if (filtroEmprestimoStatus === "atrasado") return atrasado;
      if (filtroEmprestimoStatus === "no_prazo") return !atrasado;
      return true;
    });
  }, [emprestimosAbertos, filtroEmprestimoStatus, hojeStr]);

  const emprestimosPaginados = useMemo(() => {
    const inicio = (paginaEmprestimos - 1) * ITENS_POR_PAGINA;
    return emprestimosFiltrados.slice(inicio, inicio + ITENS_POR_PAGINA);
  }, [emprestimosFiltrados, paginaEmprestimos]);

  // Leitores filtrados e paginados
  const leitoresFiltrados = useMemo(() => {
    const t = filtroLeitores.trim().toLowerCase();
    if (!t) return leitores;
    return leitores.filter(
      (l) =>
        l.nome.toLowerCase().includes(t) ||
        l.matricula.toLowerCase().includes(t) ||
        l.documento.toLowerCase().includes(t)
    );
  }, [leitores, filtroLeitores]);

  const leitoresPaginados = useMemo(() => {
    const inicio = (paginaLeitores - 1) * ITENS_POR_PAGINA;
    return leitoresFiltrados.slice(inicio, inicio + ITENS_POR_PAGINA);
  }, [leitoresFiltrados, paginaLeitores]);

  // Obras filtradas por busca + status e paginadas
  const obrasFiltradas = useMemo(() => {
    const t = filtroAcervo.trim().toLowerCase();
    return obras.filter((o) => {
      const matchStatus =
        filtroAcervoStatus === "todos" ||
        (filtroAcervoStatus === "disponivel" && o.quantidade_disponivel > 0) ||
        (filtroAcervoStatus === "indisponivel" && o.quantidade_disponivel === 0);
      const matchTermo =
        !t ||
        o.titulo.toLowerCase().includes(t) ||
        o.autor.toLowerCase().includes(t) ||
        o.categoria.toLowerCase().includes(t) ||
        (o.codigo_barras && o.codigo_barras.toLowerCase().includes(t));
      return matchStatus && matchTermo;
    });
  }, [obras, filtroAcervo, filtroAcervoStatus]);

  const obrasPaginadas = useMemo(() => {
    const inicio = (paginaAcervo - 1) * ITENS_POR_PAGINA;
    return obrasFiltradas.slice(inicio, inicio + ITENS_POR_PAGINA);
  }, [obrasFiltradas, paginaAcervo]);

  // Avisos elegíveis hoje (lembretes de 1 dia antes + avisos de atraso)
  const avisosElegiveis = useMemo(
    () => identificarAvisosElegiveis(emprestimosAbertos),
    [emprestimosAbertos]
  );

  const chavesNotificadas = useMemo(
    () => new Set(notificacoes.map((n) => `${n.emprestimo_id}:${n.tipo}`)),
    [notificacoes]
  );

  const pendentesNotificacao = useMemo(
    () => avisosElegiveis.filter((a) => !chavesNotificadas.has(`${a.emprestimo.id}:${a.tipo}`)),
    [avisosElegiveis, chavesNotificadas]
  );

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-950">
            Recepção
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Atendimento diário de empréstimos, devoluções, leitores, acervo e avisos de prazo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={carregarDados}
            disabled={carregando || modoOffline}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${carregando ? "animate-spin" : ""}`} />
            <span>Atualizar</span>
          </button>

          <button
            type="button"
            onClick={() => setModoOffline(!modoOffline)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition ${
              modoOffline
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : "bg-white border-stone-300 text-stone-700 hover:bg-stone-50"
            }`}
          >
            {modoOffline ? (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-700" />
                <span>Offline ({filaOffline.length} pendentes)</span>
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-700" />
                <span>{sincronizando ? "Sincronizando..." : "Conectado"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {mensagemFeedback && (
        <div
          role="alert"
          className={`bg-white border border-stone-200 border-l-4 rounded-md p-4 text-sm flex items-start gap-3 ${
            mensagemFeedback.tipo === "sucesso"
              ? "border-l-emerald-700 text-stone-800"
              : "border-l-red-700 text-stone-800"
          }`}
        >
          {mensagemFeedback.tipo === "sucesso" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <div className="flex-1">{mensagemFeedback.texto}</div>
          <button
            type="button"
            onClick={() => setMensagemFeedback(null)}
            className="text-stone-400 hover:text-stone-700"
            aria-label="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-6 border-b border-stone-200">
        <button
          type="button"
          onClick={() => setAba("emprestimo")}
          className={`pb-3 text-sm font-medium border-b-2 transition -mb-px ${
            aba === "emprestimo"
              ? "border-brand-700 text-stone-950"
              : "border-transparent text-stone-500 hover:text-stone-900"
          }`}
        >
          Empréstimos e devoluções ({emprestimosAbertos.length + solicitacoesAguardando.length})
        </button>

        <button
          type="button"
          onClick={() => setAba("leitores")}
          className={`pb-3 text-sm font-medium border-b-2 transition -mb-px ${
            aba === "leitores"
              ? "border-brand-700 text-stone-950"
              : "border-transparent text-stone-500 hover:text-stone-900"
          }`}
        >
          Leitores ({leitores.length})
        </button>

        <button
          type="button"
          onClick={() => setAba("acervo")}
          className={`pb-3 text-sm font-medium border-b-2 transition -mb-px ${
            aba === "acervo"
              ? "border-brand-700 text-stone-950"
              : "border-transparent text-stone-500 hover:text-stone-900"
          }`}
        >
          Acervo ({obras.length})
        </button>

        <button
          type="button"
          onClick={() => setAba("avisos")}
          className={`pb-3 text-sm font-medium border-b-2 transition -mb-px ${
            aba === "avisos"
              ? "border-brand-700 text-stone-950"
              : "border-transparent text-stone-500 hover:text-stone-900"
          }`}
        >
          Avisos e lembretes ({pendentesNotificacao.length})
        </button>
      </div>

      {carregando ? (
        <div className="bg-white border border-stone-200 rounded-md py-14 text-center flex flex-col items-center gap-2 text-stone-500">
          <Loader2 className="w-5 h-5 animate-spin text-brand-700" />
          <p className="text-sm">Carregando dados da biblioteca...</p>
        </div>
      ) : (
        <>
          {aba === "emprestimo" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 space-y-4">
                <div className="bg-white border border-stone-200 rounded-md p-5 space-y-4">
                  <div>
                    <h2 className="text-base font-semibold text-stone-950">
                      Registrar empréstimo
                    </h2>
                    <p className="text-xs text-stone-500 mt-1">
                      Use o leitor de código de barras ou digite os dados. Prazo padrão de 14 dias corridos.
                    </p>
                  </div>

                  <form onSubmit={handleRegistrarEmprestimo} className="space-y-3.5">
                    <div>
                      <label
                        htmlFor="input-leitor"
                        className="block text-xs font-medium text-stone-700 mb-1.5"
                      >
                        Leitor (matrícula, documento ou nome)
                      </label>
                      <input
                        id="input-leitor"
                        type="text"
                        list="lista-leitores-balcao"
                        required
                        value={buscaLeitorInput}
                        onChange={(e) => setBuscaLeitorInput(e.target.value)}
                        placeholder="Ex.: 2026001 ou nome do leitor"
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
                      />
                      <datalist id="lista-leitores-balcao">
                        {leitores.map((l) => (
                          <option key={l.id} value={l.matricula}>
                            {l.nome} ({l.documento})
                          </option>
                        ))}
                      </datalist>

                      {leitorPreview && validacaoLeitorPreview && (
                        <div
                          className={`mt-2 p-2.5 rounded border text-xs ${
                            validacaoLeitorPreview.apto
                              ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                              : "border-red-200 bg-red-50/70 text-red-950"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-medium">
                            <span>{leitorPreview.nome}</span>
                            <span className="tabular-nums">
                              {validacaoLeitorPreview.ativosCount}/
                              {REGRAS_NEGOCIO.LIMITE_LIVROS_POR_LEITOR} livros
                            </span>
                          </div>
                          <p className="text-[11px] opacity-80 mt-0.5 tabular-nums">
                            Matrícula {leitorPreview.matricula} · {validacaoLeitorPreview.idade} anos ·{" "}
                            {validacaoLeitorPreview.apto ? "Apto para empréstimo" : "Bloqueado"}
                          </p>
                          {!validacaoLeitorPreview.apto && (
                            <p className="text-[11px] mt-1 font-medium">
                              {validacaoLeitorPreview.motivosBloqueio[0]}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="input-obra"
                        className="block text-xs font-medium text-stone-700 mb-1.5"
                      >
                        Obra (código de barras ou título)
                      </label>
                      <input
                        id="input-obra"
                        type="text"
                        list="lista-obras-balcao"
                        required
                        value={buscaObraInput}
                        onChange={(e) => setBuscaObraInput(e.target.value)}
                        placeholder="Ex.: 9788503011051 ou O Quinze"
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
                      />
                      <datalist id="lista-obras-balcao">
                        {obras
                          .filter((o) => o.quantidade_disponivel > 0)
                          .map((o) => (
                            <option key={o.id} value={o.codigo_barras || o.titulo}>
                              {o.titulo} — {o.autor} ({o.quantidade_disponivel} disp.)
                            </option>
                          ))}
                      </datalist>

                      {obraPreview && (
                        <div
                          className={`mt-2 p-2.5 rounded border text-xs ${
                            obraPreview.quantidade_disponivel > 0 &&
                            (!validacaoIdadePreview || validacaoIdadePreview.permitido)
                              ? "border-stone-200 bg-stone-50 text-stone-800"
                              : "border-red-200 bg-red-50/70 text-red-950"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-medium">
                            <span className="truncate">{obraPreview.titulo}</span>
                            <span className="tabular-nums shrink-0">
                              {obraPreview.quantidade_disponivel} disp.
                            </span>
                          </div>
                          <p className="text-[11px] opacity-80 mt-0.5 tabular-nums">
                            Classificação:{" "}
                            {obraPreview.classificacao_etaria
                              ? `${obraPreview.classificacao_etaria} anos`
                              : "Livre"}{" "}
                            · Devolução até {formatarDataBR(calcularDataLimite())}
                          </p>
                          {validacaoIdadePreview && !validacaoIdadePreview.permitido && (
                            <p className="text-[11px] mt-1 font-medium">
                              {validacaoIdadePreview.mensagem}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="input-tombo"
                        className="block text-xs font-medium text-stone-700 mb-1.5"
                      >
                        Tombo do exemplar físico (opcional)
                      </label>
                      <input
                        id="input-tombo"
                        type="text"
                        value={codigoExemplarInput}
                        onChange={(e) => setCodigoExemplarInput(e.target.value)}
                        placeholder="Ex.: EX-001 (garante exclusividade do exemplar)"
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={salvando}
                      className="w-full inline-flex items-center justify-center gap-2 bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-medium py-2.5 rounded-md text-sm transition"
                    >
                      {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Confirmar empréstimo</span>
                    </button>
                  </form>
                </div>

                <div className="bg-white border border-stone-200 rounded-md p-5 space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-stone-950">
                      Devolução rápida por código
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Leia o código de barras ou informe o tombo do exemplar devolvido.
                    </p>
                  </div>
                  <form onSubmit={handleDevolucaoPorCodigo} className="flex gap-2">
                    <input
                      type="text"
                      value={codigoDevolucaoInput}
                      onChange={(e) => setCodigoDevolucaoInput(e.target.value)}
                      placeholder="Código de barras ou tombo"
                      aria-label="Código de barras para devolução"
                      className="flex-1 min-w-0 px-3 py-1.5 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
                    />
                    <button
                      type="submit"
                      disabled={salvando || !codigoDevolucaoInput.trim()}
                      className="px-3 py-1.5 rounded-md border border-stone-300 bg-white hover:bg-stone-100 disabled:opacity-50 text-xs font-medium text-stone-800 shrink-0"
                    >
                      Devolver
                    </button>
                  </form>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-4">
                {solicitacoesAguardando.length > 0 && (
                  <div className="bg-white border border-stone-200 rounded-md">
                    <div className="px-5 py-3.5 border-b border-stone-200">
                      <h2 className="text-base font-semibold text-stone-950">
                        Solicitações online aguardando retirada ({solicitacoesAguardando.length})
                      </h2>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Confirme a entrega do livro ao leitor no balcão para iniciar o prazo de 14 dias.
                      </p>
                    </div>
                    <ul className="divide-y divide-stone-200">
                      {solicitacoesAguardando.map((sol) => (
                        <li
                          key={sol.id}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium text-stone-950">
                                {sol.obra?.titulo || "Obra"}
                              </p>
                              <span className="font-mono text-[11px] text-stone-500">
                                #{sol.id.slice(0, 8).toUpperCase()}
                              </span>
                            </div>
                            <p className="text-xs text-stone-600 mt-0.5 tabular-nums">
                              {sol.leitor?.nome || "Leitor"} · Matrícula{" "}
                              {sol.leitor?.matricula || "—"} · Pedido em{" "}
                              {formatarDataBR(sol.data_emprestimo)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={salvando || modoOffline}
                              onClick={() => handleConfirmarEntrega(sol.id)}
                              className="px-3 py-1.5 rounded bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white text-xs font-medium"
                            >
                              Confirmar entrega
                            </button>
                            <button
                              type="button"
                              disabled={salvando || modoOffline}
                              onClick={() => handleCancelarSolicitacaoRecepcao(sol.id)}
                              className="px-2.5 py-1.5 rounded border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-50 text-xs font-medium text-stone-700"
                            >
                              Cancelar
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="bg-white border border-stone-200 rounded-md">
                  <div className="px-5 py-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-stone-950">
                      Exemplares emprestados em aberto
                    </h2>

                    <select
                      aria-label="Filtrar empréstimos por status"
                      value={filtroEmprestimoStatus}
                      onChange={(e) =>
                        setFiltroEmprestimoStatus(e.target.value as FiltroStatusEmprestimo)
                      }
                      className="px-2.5 py-1.5 bg-white border border-stone-300 rounded-md text-xs text-stone-800"
                    >
                      <option value="todos">Todos os status</option>
                      <option value="no_prazo">No prazo</option>
                      <option value="atrasado">Em atraso</option>
                    </select>
                  </div>

                  {emprestimosFiltrados.length === 0 ? (
                    <p className="text-sm text-stone-500 py-10 text-center">
                      Nenhum empréstimo encontrado para o filtro selecionado.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-medium uppercase tracking-wider text-stone-500">
                            <th className="py-2.5 px-4">Obra</th>
                            <th className="py-2.5 px-4">Leitor</th>
                            <th className="py-2.5 px-4">Data limite</th>
                            <th className="py-2.5 px-4 text-right">Ação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200">
                          {emprestimosPaginados.map((emp) => {
                            const atrasado = emp.data_limite < hojeStr;
                            return (
                              <tr key={emp.id} className="hover:bg-stone-50/60">
                                <td className="py-3 px-4">
                                  <p className="font-medium text-stone-950">
                                    {emp.obra?.titulo || "Obra"}
                                  </p>
                                  {emp.codigo_exemplar && (
                                    <p className="text-xs text-stone-500 tabular-nums">
                                      Cód. {emp.codigo_exemplar}
                                    </p>
                                  )}
                                </td>
                                <td className="py-3 px-4">
                                  <p className="text-stone-900">{emp.leitor?.nome || "Leitor"}</p>
                                  <p className="text-xs text-stone-500 tabular-nums">
                                    Matrícula {emp.leitor?.matricula || "—"}
                                  </p>
                                </td>
                                <td className="py-3 px-4 tabular-nums">
                                  <span className="text-stone-800">
                                    {formatarDataBR(emp.data_limite)}
                                  </span>
                                  {atrasado && (
                                    <span className="ml-2 inline-block text-[11px] font-medium px-2 py-0.5 rounded border border-red-200 bg-red-50 text-red-800">
                                      Em atraso
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    type="button"
                                    disabled={salvando}
                                    onClick={() => handleRegistrarDevolucao(emp.id)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-stone-300 bg-white hover:bg-stone-100 disabled:opacity-60 text-stone-800 text-xs font-medium transition"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Devolver</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <Pagination
                  paginaAtual={paginaEmprestimos}
                  totalItens={emprestimosFiltrados.length}
                  itensPorPagina={ITENS_POR_PAGINA}
                  onMudarPagina={setPaginaEmprestimos}
                />
              </div>
            </div>
          )}

          {aba === "leitores" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 bg-white border border-stone-200 rounded-md p-5">
                <h2 className="text-base font-semibold text-stone-950 mb-4">
                  Cadastrar leitor
                </h2>
                <form onSubmit={handleCadastrarLeitor} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Nome completo
                    </label>
                    <input
                      type="text"
                      required
                      value={novoLeitor.nome}
                      onChange={(e) => setNovoLeitor({ ...novoLeitor, nome: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Matrícula
                    </label>
                    <input
                      type="text"
                      required
                      value={novoLeitor.matricula}
                      onChange={(e) =>
                        setNovoLeitor({ ...novoLeitor, matricula: e.target.value })
                      }
                      placeholder="Ex.: 2026003"
                      className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Documento (CPF ou RG)
                    </label>
                    <input
                      type="text"
                      required
                      value={novoLeitor.documento}
                      onChange={(e) =>
                        setNovoLeitor({ ...novoLeitor, documento: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Data de nascimento
                    </label>
                    <input
                      type="date"
                      required
                      value={novoLeitor.data_nascimento}
                      onChange={(e) =>
                        setNovoLeitor({ ...novoLeitor, data_nascimento: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Telefone para contato
                    </label>
                    <input
                      type="tel"
                      required
                      value={novoLeitor.telefone}
                      onChange={(e) =>
                        setNovoLeitor({ ...novoLeitor, telefone: e.target.value })
                      }
                      placeholder="(88) 99999-0000"
                      className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={salvando || modoOffline}
                    className="w-full inline-flex items-center justify-center gap-2 bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-medium py-2.5 rounded-md text-sm transition"
                  >
                    {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Salvar leitor</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 space-y-3">
                <div className="bg-white border border-stone-200 rounded-md">
                  <div className="px-5 py-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-stone-950">
                      Leitores cadastrados
                    </h2>
                    <div className="relative w-full sm:w-64">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
                      <input
                        type="search"
                        value={filtroLeitores}
                        onChange={(e) => setFiltroLeitores(e.target.value)}
                        placeholder="Buscar nome, matrícula ou doc..."
                        className="w-full pl-8 pr-3 py-1.5 bg-white border border-stone-300 rounded-md text-xs"
                      />
                    </div>
                  </div>

                  {leitoresFiltrados.length === 0 ? (
                    <p className="text-sm text-stone-500 py-10 text-center">
                      Nenhum leitor encontrado.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-medium uppercase tracking-wider text-stone-500">
                            <th className="py-2.5 px-4">Nome / Matrícula</th>
                            <th className="py-2.5 px-4">Documento</th>
                            <th className="py-2.5 px-4">Nascimento</th>
                            <th className="py-2.5 px-4">Situação</th>
                            <th className="py-2.5 px-4 text-right">Histórico</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200">
                          {leitoresPaginados.map((l) => (
                            <tr key={l.id} className="hover:bg-stone-50/60">
                              <td className="py-3 px-4">
                                <p className="font-medium text-stone-950">{l.nome}</p>
                                <p className="text-xs text-stone-500 tabular-nums">
                                  Matrícula {l.matricula}
                                </p>
                              </td>
                              <td className="py-3 px-4 tabular-nums text-stone-700">
                                {l.documento}
                              </td>
                              <td className="py-3 px-4 tabular-nums text-stone-700">
                                {formatarDataBR(l.data_nascimento)}
                              </td>
                              <td className="py-3 px-4">
                                {l.suspenso_ate && l.suspenso_ate >= hojeStr ? (
                                  <span className="text-xs font-medium px-2 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-900">
                                    Suspenso até {formatarDataBR(l.suspenso_ate)}
                                  </span>
                                ) : (
                                  <span className="text-xs text-emerald-800 font-medium">
                                    Regular
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => setLeitorHistoricoId(l.id)}
                                  className="text-xs font-medium text-brand-700 hover:underline"
                                >
                                  Ver histórico
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {leitorHistoricoId && (
                    <div className="m-4 p-4 rounded-md bg-stone-50 border border-stone-200">
                      <div className="flex items-center justify-between mb-2.5">
                        <h3 className="text-sm font-semibold text-stone-900">
                          Histórico de empréstimos
                        </h3>
                        <button
                          type="button"
                          onClick={() => setLeitorHistoricoId(null)}
                          className="text-stone-400 hover:text-stone-700"
                          aria-label="Fechar histórico"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      {emprestimos.filter((e) => e.leitor_id === leitorHistoricoId).length === 0 ? (
                        <p className="text-xs text-stone-500">
                          Nenhum empréstimo registrado para este leitor.
                        </p>
                      ) : (
                        <ul className="divide-y divide-stone-200 text-xs text-stone-700">
                          {emprestimos
                            .filter((e) => e.leitor_id === leitorHistoricoId)
                            .map((e) => (
                              <li
                                key={e.id}
                                className="py-2 flex flex-wrap justify-between gap-2 tabular-nums"
                              >
                                <span>
                                  <strong className="font-medium text-stone-900">
                                    {e.obra?.titulo || "Obra"}
                                  </strong>{" "}
                                  · Retirado em {formatarDataBR(e.data_emprestimo)}
                                </span>
                                <span className="text-stone-600">
                                  {e.status === "devolvido" && e.data_devolucao
                                    ? `Devolvido em ${formatarDataBR(e.data_devolucao)}`
                                    : `Em aberto (até ${formatarDataBR(e.data_limite)})`}
                                </span>
                              </li>
                            ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>

                <Pagination
                  paginaAtual={paginaLeitores}
                  totalItens={leitoresFiltrados.length}
                  itensPorPagina={ITENS_POR_PAGINA}
                  onMudarPagina={setPaginaLeitores}
                />
              </div>
            </div>
          )}

          {aba === "acervo" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 bg-white border border-stone-200 rounded-md p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-semibold text-stone-950">
                    {obraEditandoId ? "Editar obra" : "Catalogar nova obra"}
                  </h2>
                  {obraEditandoId && (
                    <button
                      type="button"
                      onClick={cancelarEdicaoObra}
                      className="text-xs text-stone-500 hover:text-stone-900"
                    >
                      Cancelar
                    </button>
                  )}
                </div>

                <form onSubmit={handleSalvarObra} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Título da obra
                    </label>
                    <input
                      type="text"
                      required
                      value={formObra.titulo}
                      onChange={(e) => setFormObra({ ...formObra, titulo: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Autor(a)
                    </label>
                    <input
                      type="text"
                      required
                      value={formObra.autor}
                      onChange={(e) => setFormObra({ ...formObra, autor: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Categoria
                    </label>
                    <input
                      type="text"
                      required
                      value={formObra.categoria}
                      onChange={(e) => setFormObra({ ...formObra, categoria: e.target.value })}
                      placeholder="Ex.: Literatura Brasileira"
                      className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Código de barras (opcional)
                    </label>
                    <input
                      type="text"
                      value={formObra.codigo_barras}
                      onChange={(e) =>
                        setFormObra({ ...formObra, codigo_barras: e.target.value })
                      }
                      placeholder="Ex.: 9788503011051"
                      className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Idade mínima
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formObra.classificacao_etaria}
                        onChange={(e) =>
                          setFormObra({ ...formObra, classificacao_etaria: e.target.value })
                        }
                        placeholder="Livre"
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Exemplares
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={formObra.quantidade_total}
                        onChange={(e) =>
                          setFormObra({ ...formObra, quantidade_total: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={salvando || modoOffline}
                    className="w-full inline-flex items-center justify-center gap-2 bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-medium py-2.5 rounded-md text-sm transition"
                  >
                    {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{obraEditandoId ? "Salvar alterações" : "Cadastrar obra"}</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 space-y-3">
                <div className="bg-white border border-stone-200 rounded-md">
                  <div className="px-5 py-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-stone-950">Acervo catalogado</h2>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <div className="relative flex-1 sm:w-52">
                        <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
                        <input
                          type="search"
                          value={filtroAcervo}
                          onChange={(e) => setFiltroAcervo(e.target.value)}
                          placeholder="Buscar título, autor, código..."
                          className="w-full pl-8 pr-3 py-1.5 bg-white border border-stone-300 rounded-md text-xs"
                        />
                      </div>

                      <select
                        aria-label="Filtrar obras por disponibilidade"
                        value={filtroAcervoStatus}
                        onChange={(e) =>
                          setFiltroAcervoStatus(e.target.value as FiltroStatusObra)
                        }
                        className="px-2.5 py-1.5 bg-white border border-stone-300 rounded-md text-xs text-stone-800"
                      >
                        <option value="todos">Todos os status</option>
                        <option value="disponivel">Disponíveis</option>
                        <option value="indisponivel">Indisponíveis</option>
                      </select>
                    </div>
                  </div>

                  {obrasFiltradas.length === 0 ? (
                    <p className="text-sm text-stone-500 py-10 text-center">
                      Nenhuma obra encontrada para os filtros selecionados.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-medium uppercase tracking-wider text-stone-500">
                            <th className="py-2.5 px-4">Título / Autor</th>
                            <th className="py-2.5 px-4">Categoria</th>
                            <th className="py-2.5 px-4">Classificação</th>
                            <th className="py-2.5 px-4">Status</th>
                            <th className="py-2.5 px-4 text-right">Ação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200">
                          {obrasPaginadas.map((o) => {
                            const disp = o.quantidade_disponivel > 0;
                            return (
                              <tr key={o.id} className="hover:bg-stone-50/60">
                                <td className="py-3 px-4">
                                  <p className="font-medium text-stone-950">{o.titulo}</p>
                                  <p className="text-xs text-stone-500">
                                    {o.autor}
                                    {o.codigo_barras ? ` · Cód. ${o.codigo_barras}` : ""}
                                  </p>
                                </td>
                                <td className="py-3 px-4 text-stone-700">{o.categoria}</td>
                                <td className="py-3 px-4 text-stone-700">
                                  {o.classificacao_etaria
                                    ? `${o.classificacao_etaria} anos`
                                    : "Livre"}
                                </td>
                                <td className="py-3 px-4 tabular-nums">
                                  <div className="inline-flex items-center gap-1.5 text-xs font-medium">
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        disp ? "bg-emerald-700" : "bg-stone-400"
                                      }`}
                                    />
                                    <span className={disp ? "text-emerald-900" : "text-stone-500"}>
                                      {o.quantidade_disponivel}/{o.quantidade_total}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() => iniciarEdicaoObra(o)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Editar</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <Pagination
                  paginaAtual={paginaAcervo}
                  totalItens={obrasFiltradas.length}
                  itensPorPagina={ITENS_POR_PAGINA}
                  onMudarPagina={setPaginaAcervo}
                />
              </div>
            </div>
          )}

          {aba === "avisos" && (
            <div className="space-y-6">
              {!tabelaNotifDisponivel && (
                <div
                  role="alert"
                  className="bg-white border border-stone-200 border-l-4 border-l-amber-600 rounded-md p-4 text-xs text-stone-700"
                >
                  Para salvar o histórico de envios no banco, execute a migração{" "}
                  <code className="font-mono bg-stone-100 px-1 py-0.5 rounded">
                    supabase/migrations/002_notificacoes.sql
                  </code>{" "}
                  no SQL Editor do Supabase.
                </div>
              )}

              <div className="bg-white border border-stone-200 rounded-md">
                <div className="px-5 py-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-stone-950">
                      Avisos de atraso e lembretes de devolução
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Empréstimos que vencem amanhã recebem lembrete; empréstimos vencidos recebem aviso de atraso no telefone cadastrado.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={processandoAvisos || modoOffline || !tabelaNotifDisponivel}
                    onClick={handleProcessarAvisosDoDia}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white text-xs font-medium transition"
                  >
                    {processandoAvisos ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Processar avisos do dia</span>
                  </button>
                </div>

                {avisosElegiveis.length === 0 ? (
                  <p className="text-sm text-stone-500 py-10 text-center">
                    Nenhum empréstimo vencendo amanhã ou em atraso no momento.
                  </p>
                ) : (
                  <div className="divide-y divide-stone-200">
                    {avisosElegiveis.map((aviso) => {
                      const jaEnviado = chavesNotificadas.has(
                        `${aviso.emprestimo.id}:${aviso.tipo}`
                      );
                      const whatsappUrl = gerarLinkWhatsApp(aviso.telefone, aviso.mensagem);

                      return (
                        <div
                          key={`${aviso.emprestimo.id}-${aviso.tipo}`}
                          className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                                  aviso.tipo === "aviso_atraso"
                                    ? "border-red-200 bg-red-50 text-red-800"
                                    : "border-amber-200 bg-amber-50 text-amber-900"
                                }`}
                              >
                                {aviso.tipo === "aviso_atraso"
                                  ? `Atraso (${aviso.diasAtraso} dia${aviso.diasAtraso > 1 ? "s" : ""})`
                                  : "Lembrete (vence amanhã)"}
                              </span>
                              <span className="text-sm font-semibold text-stone-950">
                                {aviso.emprestimo.leitor?.nome || "Leitor"}
                              </span>
                              <span className="text-xs text-stone-500 tabular-nums">
                                {aviso.telefone || "Telefone não informado"}
                              </span>
                            </div>

                            <p className="text-xs text-stone-600">{aviso.mensagem}</p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {jaEnviado ? (
                              <span className="text-xs font-medium text-emerald-800 px-2.5 py-1 rounded border border-emerald-200 bg-emerald-50">
                                Registrado
                              </span>
                            ) : (
                              <>
                                {whatsappUrl && (
                                  <a
                                    href={whatsappUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => {
                                      if (tabelaNotifDisponivel && !modoOffline) {
                                        handleRegistrarEnvioManual(aviso);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-stone-300 bg-white hover:bg-stone-50 text-xs font-medium text-stone-800"
                                  >
                                    <span>Enviar WhatsApp</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                                {tabelaNotifDisponivel && (
                                  <button
                                    type="button"
                                    disabled={salvando || modoOffline}
                                    onClick={() => handleRegistrarEnvioManual(aviso)}
                                    className="px-3 py-1.5 rounded bg-brand-700 hover:bg-brand-800 disabled:opacity-50 text-white text-xs font-medium"
                                  >
                                    Marcar enviado
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {notificacoes.length > 0 && (
                <div className="bg-white border border-stone-200 rounded-md">
                  <div className="px-5 py-3.5 border-b border-stone-200">
                    <h3 className="text-sm font-semibold text-stone-950">
                      Histórico recente de avisos enviados
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-medium uppercase tracking-wider text-stone-500">
                          <th className="py-2 px-4">Tipo</th>
                          <th className="py-2 px-4">Telefone</th>
                          <th className="py-2 px-4">Mensagem</th>
                          <th className="py-2 px-4">Data</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 text-stone-700">
                        {notificacoes.map((n) => (
                          <tr key={n.id}>
                            <td className="py-2.5 px-4 whitespace-nowrap font-medium">
                              {n.tipo === "aviso_atraso"
                                ? "Aviso de atraso"
                                : "Lembrete de devolução"}
                            </td>
                            <td className="py-2.5 px-4 whitespace-nowrap tabular-nums">
                              {n.telefone_destino}
                            </td>
                            <td className="py-2.5 px-4">{n.mensagem}</td>
                            <td className="py-2.5 px-4 whitespace-nowrap tabular-nums text-stone-500">
                              {formatarDataBR(n.enviada_em || n.criado_em)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
