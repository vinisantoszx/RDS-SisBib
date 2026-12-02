"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  paginaAtual: number;
  totalItens: number;
  itensPorPagina: number;
  onMudarPagina: (novaPagina: number) => void;
}

export function Pagination({
  paginaAtual,
  totalItens,
  itensPorPagina,
  onMudarPagina,
}: PaginationProps) {
  const totalPaginas = Math.max(1, Math.ceil(totalItens / itensPorPagina));

  if (totalItens === 0) return null;

  const inicio = (paginaAtual - 1) * itensPorPagina + 1;
  const fim = Math.min(paginaAtual * itensPorPagina, totalItens);

  // Calcula janela compacta de páginas visíveis
  const paginas: (number | "...")[] = [];
  if (totalPaginas <= 5) {
    for (let i = 1; i <= totalPaginas; i++) paginas.push(i);
  } else {
    paginas.push(1);
    if (paginaAtual > 3) paginas.push("...");
    const start = Math.max(2, paginaAtual - 1);
    const end = Math.min(totalPaginas - 1, paginaAtual + 1);
    for (let i = start; i <= end; i++) paginas.push(i);
    if (paginaAtual < totalPaginas - 2) paginas.push("...");
    paginas.push(totalPaginas);
  }

  return (
    <nav
      aria-label="Paginação"
      className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 text-xs text-stone-600"
    >
      <p className="tabular-nums">
        Exibindo <strong className="font-medium text-stone-900">{inicio}</strong>–
        <strong className="font-medium text-stone-900">{fim}</strong> de{" "}
        <strong className="font-medium text-stone-900">{totalItens}</strong>
      </p>

      {totalPaginas > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={paginaAtual <= 1}
            onClick={() => onMudarPagina(paginaAtual - 1)}
            aria-label="Página anterior"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:pointer-events-none transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Anterior</span>
          </button>

          {paginas.map((item, idx) =>
            item === "..." ? (
              <span key={`ellipsis-${idx}`} className="px-2 text-stone-400" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onMudarPagina(item)}
                aria-current={item === paginaAtual ? "page" : undefined}
                className={`min-w-[30px] px-2 py-1.5 rounded border text-center tabular-nums transition ${
                  item === paginaAtual
                    ? "border-brand-700 bg-brand-700 text-white font-medium"
                    : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            disabled={paginaAtual >= totalPaginas}
            onClick={() => onMudarPagina(paginaAtual + 1)}
            aria-label="Próxima página"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:pointer-events-none transition"
          >
            <span className="hidden sm:inline">Próxima</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  );
}
