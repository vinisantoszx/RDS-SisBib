"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen } from "lucide-react";
import { AuthNavButton } from "./AuthNavButton";

const NAV_ITEMS = [
  { href: "/", label: "Acervo" },
  { href: "/recepcao", label: "Recepção" },
  { href: "/relatorios", label: "Relatórios" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="bg-white border-b border-stone-200">
      <div className="h-1 bg-brand-800" aria-hidden="true" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="min-h-[64px] py-3 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <BookOpen
              className="w-5 h-5 text-brand-700 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="leading-tight">
              <span className="text-base font-semibold tracking-tight text-stone-950 block">
                SisBib
              </span>
              <span className="text-[11px] text-stone-500 block">
                Biblioteca Municipal de Choró
              </span>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <nav aria-label="Navegação principal" className="flex items-center gap-4 sm:gap-6">
              {NAV_ITEMS.map((item) => {
                const ativo =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={ativo ? "page" : undefined}
                    className={`text-sm py-1 border-b-2 transition ${ativo
                      ? "border-brand-700 text-stone-950 font-medium"
                      : "border-transparent text-stone-600 hover:text-stone-950"
                      }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <AuthNavButton />
          </div>
        </div>
      </div>
    </header>
  );
}
