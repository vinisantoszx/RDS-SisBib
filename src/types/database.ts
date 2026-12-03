export type RoleUsuario = "leitor" | "bibliotecario" | "gestor";

export interface PerfilUsuario {
  user_id: string;
  role: RoleUsuario;
  criado_em: string;
}

export interface Leitor {
  id: string;
  user_id?: string | null;
  nome: string;
  matricula: string;
  documento: string;
  data_nascimento: string; // YYYY-MM-DD
  telefone: string;
  suspenso_ate: string | null; // YYYY-MM-DD
  criado_em: string;
  atualizado_em: string;
}

export interface Obra {
  id: string;
  titulo: string;
  autor: string;
  categoria: string;
  codigo_barras: string | null;
  classificacao_etaria: number | null; // null = Livre
  quantidade_total: number;
  quantidade_disponivel: number;
  criado_em: string;
  atualizado_em: string;
}

export type StatusEmprestimo = "solicitado" | "aberto" | "devolvido" | "cancelado";

export interface Emprestimo {
  id: string;
  leitor_id: string;
  obra_id: string;
  codigo_exemplar: string | null;
  data_emprestimo: string;
  data_limite: string; // YYYY-MM-DD
  data_devolucao: string | null;
  status: StatusEmprestimo;
  operador_id: string | null;
  criado_em: string;
  leitor?: Pick<Leitor, "id" | "nome" | "matricula" | "telefone">;
  obra?: Pick<Obra, "id" | "titulo" | "autor" | "classificacao_etaria">;
}

export type TipoNotificacao = "lembrete_devolucao" | "aviso_atraso";
export type StatusNotificacao = "pendente" | "enviada" | "falha";

export interface Notificacao {
  id: string;
  emprestimo_id: string;
  leitor_id: string;
  tipo: TipoNotificacao;
  telefone_destino: string;
  mensagem: string;
  canal: "whatsapp" | "sms" | "webhook";
  status: StatusNotificacao;
  enviada_em: string | null;
  criado_em: string;
}

export interface ConsultaPublicaEmprestimo {
  emprestimo_id: string;
  titulo_obra: string;
  autor_obra: string;
  data_emprestimo: string;
  data_limite: string;
  em_atraso: boolean;
}
