import { Leitor, Emprestimo } from "@/types/database";

export const REGRAS_NEGOCIO = {
  PRAZO_EMPRESTIMO_DIAS: 14,
  LIMITE_LIVROS_POR_LEITOR: 3,
  DIAS_SUSPENSAO_POR_DIA_ATRASO: 1,
} as const;

export function calcularDataLimite(dataBase: Date = new Date()): string {
  const limite = new Date(dataBase);
  limite.setDate(limite.getDate() + REGRAS_NEGOCIO.PRAZO_EMPRESTIMO_DIAS);
  return limite.toISOString().split("T")[0];
}

export function calcularIdade(dataNascimento: string, dataReferencia: Date = new Date()): number {
  const nascimento = new Date(`${dataNascimento}T00:00:00`);
  let idade = dataReferencia.getFullYear() - nascimento.getFullYear();
  const mesDiff = dataReferencia.getMonth() - nascimento.getMonth();
  if (mesDiff < 0 || (mesDiff === 0 && dataReferencia.getDate() < nascimento.getDate())) {
    idade--;
  }
  return idade;
}

export function validarClassificacaoEtaria(
  dataNascimentoLeitor: string,
  classificacaoEtariaObra: number | null
): { permitido: boolean; idadeLeitor: number; mensagem?: string } {
  const idadeLeitor = calcularIdade(dataNascimentoLeitor);

  if (classificacaoEtariaObra === null || classificacaoEtariaObra <= 0) {
    return { permitido: true, idadeLeitor };
  }

  if (idadeLeitor < classificacaoEtariaObra) {
    return {
      permitido: false,
      idadeLeitor,
      mensagem: `Empréstimo não permitido: esta obra tem classificação indicativa de ${classificacaoEtariaObra} anos e o leitor possui ${idadeLeitor} anos.`,
    };
  }

  return { permitido: true, idadeLeitor };
}

export function validarSituacaoLeitorParaEmprestimo(
  leitor: Leitor,
  emprestimosAbertos: Emprestimo[],
  hojeStr: string = new Date().toISOString().split("T")[0]
): { apto: boolean; motivosBloqueio: string[] } {
  const motivosBloqueio: string[] = [];

  const atrasados = emprestimosAbertos.filter(
    (e) => e.status === "aberto" && e.data_limite < hojeStr
  );
  if (atrasados.length > 0) {
    const titulos = atrasados
      .map((e) => e.obra?.titulo || `Empréstimo #${e.id.slice(0, 6)}`)
      .join(", ");
    motivosBloqueio.push(
      `Leitor possui ${atrasados.length} devolução(ões) em atraso (${titulos}). Regularize a pendência para liberar novos empréstimos.`
    );
  }

  if (leitor.suspenso_ate && leitor.suspenso_ate >= hojeStr) {
    motivosBloqueio.push(
      `Leitor suspenso de novos empréstimos até ${formatarDataBR(leitor.suspenso_ate)} por devolução em atraso.`
    );
  }

  const ativos = emprestimosAbertos.filter(
    (e) => e.status === "aberto" || e.status === "solicitado"
  );

  if (ativos.length >= REGRAS_NEGOCIO.LIMITE_LIVROS_POR_LEITOR) {
    motivosBloqueio.push(
      `Limite atingido: o leitor já possui ${ativos.length} obras entre empréstimos ativos e solicitações (máximo de ${REGRAS_NEGOCIO.LIMITE_LIVROS_POR_LEITOR} por leitor).`
    );
  }

  return {
    apto: motivosBloqueio.length === 0,
    motivosBloqueio,
  };
}

export function calcularSuspensaoDevolucao(
  dataLimiteStr: string,
  dataDevolucao: Date = new Date()
): { diasAtraso: number; suspensoAte: string | null } {
  const limite = new Date(`${dataLimiteStr}T00:00:00`);
  const devolucaoMeiaNoite = new Date(
    dataDevolucao.getFullYear(),
    dataDevolucao.getMonth(),
    dataDevolucao.getDate()
  );

  const diffMs = devolucaoMeiaNoite.getTime() - limite.getTime();
  const diasAtraso = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));

  if (diasAtraso === 0) {
    return { diasAtraso: 0, suspensoAte: null };
  }

  const dataSuspensao = new Date(devolucaoMeiaNoite);
  dataSuspensao.setDate(
    dataSuspensao.getDate() + diasAtraso * REGRAS_NEGOCIO.DIAS_SUSPENSAO_POR_DIA_ATRASO
  );

  return {
    diasAtraso,
    suspensoAte: dataSuspensao.toISOString().split("T")[0],
  };
}

export function formatarDataBR(dataISO: string): string {
  const [ano, mes, dia] = dataISO.split("T")[0].split("-");
  if (!ano || !mes || !dia) return dataISO;
  return `${dia}/${mes}/${ano}`;
}
