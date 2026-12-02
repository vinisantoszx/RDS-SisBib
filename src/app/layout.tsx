import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: "SisBib — Biblioteca Municipal de Choró",
  description:
    "Sistema de gestão de acervo, empréstimos e consulta pública da Biblioteca Municipal de Choró.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen flex flex-col bg-[#faf9f6] text-stone-900 antialiased">
        <a
          href="#conteudo-principal"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-brand-800 focus:text-white focus:px-4 focus:py-2 focus:rounded text-sm"
        >
          Pular para o conteúdo principal
        </a>

        <SiteHeader />

        <main
          id="conteudo-principal"
          className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10"
        >
          {children}
        </main>

        <footer className="border-t border-stone-200 bg-white mt-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-stone-500">
            <p>
              Biblioteca Municipal de Choró — Secretaria Municipal de Cultura e Educação
            </p>
            <p>Proteção de Dados (Lei nº 13.709/2018)</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
