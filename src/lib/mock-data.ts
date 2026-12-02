import { Leitor, Obra, Emprestimo } from "@/types/database";

/**
 * Dados iniciais de demonstração para que o sistema possa ser visualizado e testado
 * mesmo antes de conectar as credenciais do Supabase (.env.local)
 */
export const OBRAS_MOCK: Obra[] = [
  {
    id: "obra-1",
    titulo: "O Quinze",
    autor: "Rachel de Queiroz",
    categoria: "Literatura Brasileira",
    codigo_barras: "7891000000011",
    classificacao_etaria: 12,
    quantidade_total: 5,
    quantidade_disponivel: 4,
    criado_em: "2026-11-01T10:00:00Z",
    atualizado_em: "2026-11-01T10:00:00Z",
  },
  {
    id: "obra-2",
    titulo: "Dom Casmurro",
    autor: "Machado de Assis",
    categoria: "Romance Clássico",
    codigo_barras: "7891000000028",
    classificacao_etaria: null, // Livre
    quantidade_total: 4,
    quantidade_disponivel: 4,
    criado_em: "2026-11-01T10:00:00Z",
    atualizado_em: "2026-11-01T10:00:00Z",
  },
  {
    id: "obra-3",
    titulo: "Capitães da Areia",
    autor: "Jorge Amado",
    categoria: "Literatura Brasileira",
    codigo_barras: "7891000000035",
    classificacao_etaria: 14,
    quantidade_total: 3,
    quantidade_disponivel: 0,
    criado_em: "2026-11-01T10:00:00Z",
    atualizado_em: "2026-11-01T10:00:00Z",
  },
  {
    id: "obra-4",
    titulo: "Iracema",
    autor: "José de Alencar",
    categoria: "Literatura Cearense",
    codigo_barras: "7891000000042",
    classificacao_etaria: null,
    quantidade_total: 6,
    quantidade_disponivel: 5,
    criado_em: "2026-11-01T10:00:00Z",
    atualizado_em: "2026-11-01T10:00:00Z",
  },
];

export const LEITORES_MOCK: Leitor[] = [
  {
    id: "leitor-1",
    nome: "Maria Clara Oliveira",
    matricula: "2026001",
    documento: "123.456.789-00",
    data_nascimento: "2008-05-14",
    telefone: "(88) 99911-2233",
    suspenso_ate: null,
    criado_em: "2026-11-02T09:00:00Z",
    atualizado_em: "2026-11-02T09:00:00Z",
  },
  {
    id: "leitor-2",
    nome: "Pedro Henrique Lima",
    matricula: "2026002",
    documento: "987.654.321-11",
    data_nascimento: "2014-08-20", // 12 anos
    telefone: "(88) 99822-3344",
    suspenso_ate: null,
    criado_em: "2026-11-03T11:00:00Z",
    atualizado_em: "2026-11-03T11:00:00Z",
  },
];

export const EMPRESTIMOS_MOCK: Emprestimo[] = [
  {
    id: "emp-1",
    leitor_id: "leitor-1",
    obra_id: "obra-1",
    codigo_exemplar: "7891000000011",
    data_emprestimo: "2026-11-20T14:00:00Z",
    data_limite: "2026-12-04",
    data_devolucao: null,
    status: "aberto",
    operador_id: null,
    criado_em: "2026-11-20T14:00:00Z",
    leitor: {
      id: "leitor-1",
      nome: "Maria Clara Oliveira",
      matricula: "2026001",
      telefone: "(88) 99911-2233",
    },
    obra: {
      id: "obra-1",
      titulo: "O Quinze",
      autor: "Rachel de Queiroz",
      classificacao_etaria: 12,
    },
  },
  {
    id: "emp-2",
    leitor_id: "leitor-2",
    obra_id: "obra-4",
    codigo_exemplar: "7891000000042",
    data_emprestimo: "2026-11-10T10:30:00Z",
    data_limite: "2026-11-24", // Em atraso
    data_devolucao: null,
    status: "aberto",
    operador_id: null,
    criado_em: "2026-11-10T10:30:00Z",
    leitor: {
      id: "leitor-2",
      nome: "Pedro Henrique Lima",
      matricula: "2026002",
      telefone: "(88) 99822-3344",
    },
    obra: {
      id: "obra-4",
      titulo: "Iracema",
      autor: "José de Alencar",
      classificacao_etaria: null,
    },
  },
];
