"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { Search, AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatarDataBR } from "@/lib/regras-negocio";
import { isStaffRole, obterRoleUsuario } from "@/lib/auth-role";
import { ConsultaPublicaEmprestimo, Obra, RoleUsuario } from "@/types/database";
import { Pagination } from "@/components/Pagination";
import { EmprestimoModal } from "@/components/EmprestimoModal";

type FiltroStatusObra = "todos" | "disponivel" | "indisponivel";
const ITENS_POR_PAGINA = 10;

export default function ConsultaPublicaPage() {
  const [abaAtiva, setAbaAtiva] = useState<"acervo" | "meus-emprestimos">("acervo");

  const [obras, setObras] = useState<Obra[]>([]);
  const [carregandoObras, setCarregandoObras] = useState(true);
  const [erroObras, setErroObras] = useState<string | null>(null);
  const [termoBusca, setTermoBusca] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState("Todas");
  const [statusFiltro, setStatusFiltro] = useState<FiltroStatusObra>("todos");
  const [paginaAtual, setPaginaAtual] = useState(1);

  const [roleUsuario, setRoleUsuario] = useState<RoleUsuario | null>(null);
  const [obraParaEmprestimo, setObraParaEmprestimo] = useState<Obra | null>(null);

  const [documentoInput, setDocumentoInput] = useState("");
  const [dataNascimentoInput, setDataNascimentoInput] = useState("");
  const [consultandoEmprestimos, setConsultandoEmprestimos] = useState(false);
  const [consultaRealizada, setConsultaRealizada] = useState(false);
  const [erroConsulta, setErroConsulta] = useState<string | null>(null);
  const [meusEmprestimos, setMeusEmprestimos] = useState<ConsultaPublicaEmprestimo[]>([]);

  async function carregarAcervo() {
    setCarregandoObras(true);
    setErroObras(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("obras")
        .select("*")
        .order("titulo", { ascending: true });

      if (error) {
        setErroObras(`Não foi possível carregar o acervo: ${error.message}`);
        return;
      }

      setObras((data as Obra[]) ?? []);
    } catch {
      setErroObras("Erro de conexão ao consultar o acervo.");
    } finally {
      setCarregandoObras(false);
    }
  }

  useEffect(() => {
    carregarAcervo();

    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (data.user) {
        const r = await obterRoleUsuario(supabase, data.user);
        setRoleUsuario(r);
      } else {
        setRoleUsuario(null);
      }
    });
  }, []);

  useEffect(() => {
    setPaginaAtual(1);
  }, [termoBusca, categoriaFiltro, statusFiltro]);

  const categorias = useMemo(() => {
    const cats = Array.from(new Set(obras.map((o) => o.categoria))).sort();
    return ["Todas", ...cats];
  }, [obras]);

  const obrasFiltradas = useMemo(() => {
    const termo = termoBusca.trim().toLowerCase();
    return obras.filter((obra) => {
      const correspondeCategoria =
        categoriaFiltro === "Todas" || obra.categoria === categoriaFiltro;
      const correspondeStatus =
        statusFiltro === "todos" ||
        (statusFiltro === "disponivel" && obra.quantidade_disponivel > 0) ||
        (statusFiltro === "indisponivel" && obra.quantidade_disponivel === 0);
      const correspondeTermo =
        !termo ||
        obra.titulo.toLowerCase().includes(termo) ||
        obra.autor.toLowerCase().includes(termo) ||
        obra.categoria.toLowerCase().includes(termo);
      return correspondeCategoria && correspondeStatus && correspondeTermo;
    });
  }, [obras, termoBusca, categoriaFiltro, statusFiltro]);

  const obrasPaginadas = useMemo(() => {
    const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;
    return obrasFiltradas.slice(inicio, inicio + ITENS_POR_PAGINA);
  }, [obrasFiltradas, paginaAtual]);

  function handleObraSolicitada(obraId: string) {
    setObras((prev) =>
      prev.map((o) =>
        o.id === obraId
          ? { ...o, quantidade_disponivel: Math.max(0, o.quantidade_disponivel - 1) }
          : o
      )
    );
  }

  async function handleConsultarEmprestimos(e: React.FormEvent) {
    e.preventDefault();
    const docLimpo = documentoInput.trim();
    if (!docLimpo || !dataNascimentoInput) return;

    setConsultandoEmprestimos(true);
    setErroConsulta(null);
    setConsultaRealizada(false);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("consultar_emprestimos_leitor", {
        p_documento: docLimpo,
        p_data_nascimento: dataNascimentoInput,
      });

      if (error) {
        setErroConsulta(`Não foi possível realizar a consulta: ${error.message}`);
        return;
      }

      setMeusEmprestimos((data as ConsultaPublicaEmprestimo[]) ?? []);
      setConsultaRealizada(true);
    } catch {
      setErroConsulta("Não foi possível consultar seus empréstimos no momento.");
    } finally {
      setConsultandoEmprestimos(false);
    }
  }

  const staffLogado = isStaffRole(roleUsuario);

  return (
    <div className="space-y-8">
      <section aria-labelledby="titulo-pagina" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1
              id="titulo-pagina"
              className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-950"
            >
              Consulta ao Acervo
            </h1>
            <p className="text-sm text-stone-600 mt-1.5 max-w-2xl">
              Pesquise os livros disponíveis na Biblioteca Municipal de Choró, solicite empréstimos com sua conta de leitor ou acompanhe seus prazos de devolução.
            </p>
          </div>

          {!roleUsuario && (
            <p className="text-xs text-stone-600">
              Quer retirar livros?{" "}
              <Link href="/cadastro" className="font-medium text-brand-700 hover:underline">
                Crie sua conta de leitor
              </Link>{" "}
              ou{" "}
              <Link href="/login" className="font-medium text-brand-700 hover:underline">
                entre
              </Link>
              .
            </p>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Opções de consulta pública"
          className="flex gap-6 border-b border-stone-200"
        >
          <button
            role="tab"
            aria-selected={abaAtiva === "acervo"}
            onClick={() => setAbaAtiva("acervo")}
            className={`pb-3 text-sm font-medium border-b-2 transition -mb-px ${
              abaAtiva === "acervo"
                ? "border-brand-700 text-stone-950"
                : "border-transparent text-stone-500 hover:text-stone-900"
            }`}
          >
            Catálogo de obras
          </button>

          <button
            role="tab"
            aria-selected={abaAtiva === "meus-emprestimos"}
            onClick={() => setAbaAtiva("meus-emprestimos")}
            className={`pb-3 text-sm font-medium border-b-2 transition -mb-px ${
              abaAtiva === "meus-emprestimos"
                ? "border-brand-700 text-stone-950"
                : "border-transparent text-stone-500 hover:text-stone-900"
            }`}
          >
            Consulta rápida de prazos
          </button>
        </div>
      </section>

      {abaAtiva === "acervo" && (
        <section aria-label="Catálogo de obras do acervo" className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label htmlFor="busca-obra" className="block text-xs font-medium text-stone-600 mb-1.5">
                Pesquisar por título, autor ou categoria
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-stone-400 absolute left-3 top-2.5"
                  aria-hidden="true"
                />
                <input
                  id="busca-obra"
                  type="search"
                  value={termoBusca}
                  onChange={(e) => setTermoBusca(e.target.value)}
                  placeholder="Digite o título do livro, autor ou gênero"
                  className="w-full pl-9 pr-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-700"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="filtro-categoria"
                className="block text-xs font-medium text-stone-600 mb-1.5"
              >
                Categoria
              </label>
              <select
                id="filtro-categoria"
                value={categoriaFiltro}
                onChange={(e) => setCategoriaFiltro(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900 focus:border-brand-700"
              >
                {categorias.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="filtro-status"
                className="block text-xs font-medium text-stone-600 mb-1.5"
              >
                Disponibilidade
              </label>
              <select
                id="filtro-status"
                value={statusFiltro}
                onChange={(e) => setStatusFiltro(e.target.value as FiltroStatusObra)}
                className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900 focus:border-brand-700"
              >
                <option value="todos">Todos os status</option>
                <option value="disponivel">Disponíveis</option>
                <option value="indisponivel">Indisponíveis</option>
              </select>
            </div>
          </div>

          {erroObras && (
            <div
              role="alert"
              className="bg-white border border-stone-200 border-l-4 border-l-red-700 rounded-md p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-800"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
                <span>{erroObras}</span>
              </div>
              <button
                type="button"
                onClick={carregarAcervo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tentar novamente</span>
              </button>
            </div>
          )}

          {carregandoObras ? (
            <div className="bg-white border border-stone-200 rounded-md py-14 text-center flex flex-col items-center gap-2 text-stone-500">
              <Loader2 className="w-5 h-5 animate-spin text-brand-700" aria-hidden="true" />
              <p className="text-sm">Carregando acervo...</p>
            </div>
          ) : obrasFiltradas.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-md py-12 px-4 text-center">
              <p className="text-sm font-medium text-stone-800">
                {obras.length === 0
                  ? "Nenhuma obra cadastrada no acervo até o momento."
                  : "Nenhuma obra encontrada para os filtros selecionados."}
              </p>
              <p className="text-xs text-stone-500 mt-1">
                {obras.length === 0
                  ? "Assim que o bibliotecário catalogar os exemplares, eles aparecerão aqui."
                  : "Tente buscar por outro termo ou limpar os filtros de categoria e status."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-white border border-stone-200 rounded-md divide-y divide-stone-200">
                {obrasPaginadas.map((obra) => {
                  const disponivel = obra.quantidade_disponivel > 0;

                  return (
                    <article
                      key={obra.id}
                      className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-50/70 transition"
                    >
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold text-stone-950 leading-snug">
                          {obra.titulo}
                        </h2>
                        <p className="text-sm text-stone-600 mt-0.5">{obra.autor}</p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 mt-1.5">
                          <span>{obra.categoria}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Classificação:{" "}
                            {obra.classificacao_etaria
                              ? `${obra.classificacao_etaria} anos`
                              : "Livre"}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-100">
                        <div className="sm:text-right">
                          <div className="inline-flex items-center gap-2 text-sm font-medium">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                disponivel ? "bg-emerald-700" : "bg-stone-400"
                              }`}
                              aria-hidden="true"
                            />
                            <span className={disponivel ? "text-emerald-900" : "text-stone-600"}>
                              {disponivel ? "Disponível" : "Indisponível"}
                            </span>
                          </div>
                          <p className="text-xs text-stone-500 tabular-nums">
                            {obra.quantidade_disponivel} de {obra.quantidade_total}{" "}
                            {obra.quantidade_total === 1 ? "exemplar" : "exemplares"}
                          </p>
                        </div>

                        {disponivel && roleUsuario === "leitor" && (
                          <button
                            type="button"
                            onClick={() => setObraParaEmprestimo(obra)}
                            className="px-3 py-1.5 rounded-md bg-brand-700 hover:bg-brand-800 text-white text-xs font-medium transition"
                          >
                            Pedir empréstimo
                          </button>
                        )}

                        {disponivel && staffLogado && (
                          <Link
                            href={`/recepcao?obra=${encodeURIComponent(obra.codigo_barras || obra.titulo)}`}
                            className="px-3 py-1.5 rounded-md border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-xs font-medium transition"
                          >
                            Emprestar na recepção
                          </Link>
                        )}

                        {disponivel && !roleUsuario && (
                          <Link
                            href="/login?redirect=/"
                            className="px-3 py-1.5 rounded-md border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-xs font-medium transition"
                          >
                            Entrar para pedir
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              <Pagination
                paginaAtual={paginaAtual}
                totalItens={obrasFiltradas.length}
                itensPorPagina={ITENS_POR_PAGINA}
                onMudarPagina={setPaginaAtual}
              />
            </div>
          )}
        </section>
      )}

      {abaAtiva === "meus-emprestimos" && (
        <section aria-label="Consulta de empréstimos em aberto" className="space-y-5 max-w-3xl">
          <div className="bg-white border border-stone-200 rounded-md p-5 sm:p-6">
            <h2 className="text-base font-semibold text-stone-950">
              Consultar empréstimos sem login
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Informe seu documento de identificação e data de nascimento para verificar os prazos de devolução. Por privacidade, nenhum dado pessoal do cadastro é exibido nesta tela.
            </p>

            <form
              onSubmit={handleConsultarEmprestimos}
              className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-5">
                <label
                  htmlFor="doc-leitor"
                  className="block text-xs font-medium text-stone-700 mb-1.5"
                >
                  Documento de identificação
                </label>
                <input
                  id="doc-leitor"
                  type="text"
                  required
                  value={documentoInput}
                  onChange={(e) => setDocumentoInput(e.target.value)}
                  placeholder="CPF ou RG cadastrado"
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="nasc-leitor"
                  className="block text-xs font-medium text-stone-700 mb-1.5"
                >
                  Data de nascimento
                </label>
                <input
                  id="nasc-leitor"
                  type="date"
                  required
                  value={dataNascimentoInput}
                  onChange={(e) => setDataNascimentoInput(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={consultandoEmprestimos}
                  className="w-full inline-flex items-center justify-center gap-2 bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-medium px-4 py-2 rounded-md text-sm transition"
                >
                  {consultandoEmprestimos && (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>Consultar</span>
                </button>
              </div>
            </form>
          </div>

          {erroConsulta && (
            <div
              role="alert"
              className="bg-white border border-stone-200 border-l-4 border-l-red-700 rounded-md p-4 text-sm text-stone-800 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
              <span>{erroConsulta}</span>
            </div>
          )}

          {consultaRealizada && (
            <div className="bg-white border border-stone-200 rounded-md">
              <div className="px-5 py-3.5 border-b border-stone-200">
                <h3 className="text-sm font-semibold text-stone-900">Empréstimos ativos</h3>
              </div>

              {meusEmprestimos.length === 0 ? (
                <p className="px-5 py-6 text-sm text-stone-600">
                  Nenhum empréstimo em aberto encontrado para os dados informados.
                </p>
              ) : (
                <ul className="divide-y divide-stone-200">
                  {meusEmprestimos.map((emp) => (
                    <li
                      key={emp.emprestimo_id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-semibold text-stone-950">{emp.titulo_obra}</p>
                        <p className="text-xs text-stone-500 mt-0.5">{emp.autor_obra}</p>
                      </div>

                      <div className="flex items-center gap-4 text-sm">
                        <span className="text-stone-700 tabular-nums">
                          Devolução até{" "}
                          <strong className="font-semibold text-stone-950">
                            {formatarDataBR(emp.data_limite)}
                          </strong>
                        </span>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded border ${
                            emp.em_atraso
                              ? "border-red-200 bg-red-50 text-red-800"
                              : "border-emerald-200 bg-emerald-50 text-emerald-900"
                          }`}
                        >
                          {emp.em_atraso ? "Em atraso" : "No prazo"}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      {obraParaEmprestimo && (
        <EmprestimoModal
          obra={obraParaEmprestimo}
          onFechar={() => setObraParaEmprestimo(null)}
          onSolicitado={handleObraSolicitada}
        />
      )}
    </div>
  );
}
