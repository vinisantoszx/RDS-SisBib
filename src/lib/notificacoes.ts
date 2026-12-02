import { Emprestimo, TipoNotificacao } from "@/types/database";
import { formatarDataBR } from "@/lib/regras-negocio";

export interface AvisoElegivel {
  emprestimo: Emprestimo;
  tipo: TipoNotificacao;
  telefone: string;
  mensagem: string;
  diasAtraso: number;
}

/**
 * Calcula a data no formato YYYY-MM-DD somando N dias a partir de uma data base.
 */
export function adicionarDiasISO(dataBase: Date, dias: number): string {
  const d = new Date(dataBase.getFullYear(), dataBase.getMonth(), dataBase.getDate());
  d.setDate(d.getDate() + dias);
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

/**
 * Monta a mensagem padrão contendo título da obra e data limite de devolução.
 */
export function montarMensagemNotificacao(
  tipo: TipoNotificacao,
  nomeLeitor: string,
  tituloObra: string,
  dataLimiteISO: string
): string {
  const dataBR = formatarDataBR(dataLimiteISO);
  if (tipo === "lembrete_devolucao") {
    return `Olá, ${nomeLeitor}. Lembrete da Biblioteca Municipal de Choró: o prazo de devolução da obra "${tituloObra}" vence amanhã (${dataBR}).`;
  }
  return `Olá, ${nomeLeitor}. Aviso da Biblioteca Municipal de Choró: a obra "${tituloObra}" tinha devolução prevista para ${dataBR} e encontra-se em atraso. Procure a recepção para regularizar.`;
}

/**
 * Identifica empréstimos em aberto elegíveis para lembrete (1 dia antes) ou aviso de atraso.
 */
export function identificarAvisosElegiveis(
  emprestimosAbertos: Emprestimo[],
  dataReferencia: Date = new Date()
): AvisoElegivel[] {
  const hojeISO = adicionarDiasISO(dataReferencia, 0);
  const amanhaISO = adicionarDiasISO(dataReferencia, 1);
  const hojeMeiaNoite = new Date(`${hojeISO}T00:00:00`);

  const resultado: AvisoElegivel[] = [];

  for (const emp of emprestimosAbertos) {
    if (emp.status !== "aberto") continue;

    const nomeLeitor = emp.leitor?.nome || "Leitor";
    const telefone = emp.leitor?.telefone || "";
    const tituloObra = emp.obra?.titulo || "Obra emprestada";

    if (emp.data_limite < hojeISO) {
      const limiteDate = new Date(`${emp.data_limite}T00:00:00`);
      const diasAtraso = Math.max(
        1,
        Math.floor((hojeMeiaNoite.getTime() - limiteDate.getTime()) / (1000 * 60 * 60 * 24))
      );

      resultado.push({
        emprestimo: emp,
        tipo: "aviso_atraso",
        telefone,
        diasAtraso,
        mensagem: montarMensagemNotificacao("aviso_atraso", nomeLeitor, tituloObra, emp.data_limite),
      });
    } else if (emp.data_limite === amanhaISO) {
      resultado.push({
        emprestimo: emp,
        tipo: "lembrete_devolucao",
        telefone,
        diasAtraso: 0,
        mensagem: montarMensagemNotificacao(
          "lembrete_devolucao",
          nomeLeitor,
          tituloObra,
          emp.data_limite
        ),
      });
    }
  }

  return resultado.sort((a, b) => b.diasAtraso - a.diasAtraso);
}

/**
 * Formata link direto do WhatsApp (wa.me) para o telefone cadastrado do leitor.
 */
export function gerarLinkWhatsApp(telefone: string, mensagem: string): string | null {
  const digitos = telefone.replace(/\D/g, "");
  if (digitos.length < 10) return null;
  const comDDI = digitos.startsWith("55") ? digitos : `55${digitos}`;
  return `https://wa.me/${comDDI}?text=${encodeURIComponent(mensagem)}`;
}
