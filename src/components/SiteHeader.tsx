"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isStaffRole, obterRoleUsuario } from "@/lib/auth-role";
import type { RoleUsuario } from "@/types/database";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();

  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [role, setRole] = useState<RoleUsuario | null>(null);
  const [carregandoAuth, setCarregandoAuth] = useState(true);

  useEffect(() => {
    const supabase = createClient();

    async function sincronizarUsuario() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUserEmail(user?.email ?? null);
      if (user) {
        const userRole = await obterRoleUsuario(supabase, user);
        setRole(userRole);
      } else {
        setRole(null);
      }
      setCarregandoAuth(false);
    }

    sincronizarUsuario();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const user = session?.user ?? null;
      setUserEmail(user?.email ?? null);
      if (user) {
        const userRole = await obterRoleUsuario(supabase, user);
        setRole(userRole);
      } else {
        setRole(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserEmail(null);
    setRole(null);
    router.push("/");
    router.refresh();
  }

  const isStaff = isStaffRole(role);

  const navItems = isStaff
    ? [
      { href: "/", label: "Acervo e Consulta" },
      { href: "/recepcao", label: "Recepção" },
      { href: "/relatorios", label: "Relatórios" },
    ]
    : userEmail
      ? [
        { href: "/", label: "Acervo e Consulta" },
        { href: "/leitor", label: "Minha conta" },
      ]
      : [{ href: "/", label: "Acervo e Consulta" }];

  return (
    <header className="bg-white border-b border-stone-200">
      <div className="h-1.5 bg-brand-600" aria-hidden="true" />
      <div className="h-0.5 bg-accent" aria-hidden="true" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="min-h-[64px] py-3 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group">
            <img
              src="/images/logo-choro.jpeg"
              alt="Brasão do Governo Municipal de Choró"
              className="h-11 w-11 object-contain shrink-0"
            />
            <div className="leading-tight pl-3 border-l border-stone-200">
              <span className="text-base font-semibold tracking-tight text-stone-950 block">
                SisBib-Choró
              </span>
              <span className="text-[11px] text-stone-500 block">
                Biblioteca Municipal de Choró
              </span>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <nav aria-label="Navegação principal" className="flex items-center gap-4 sm:gap-6">
              {navItems.map((item) => {
                const ativo =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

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

            {carregandoAuth ? (
              <div className="w-24 h-8" aria-hidden="true" />
            ) : userEmail ? (
              <div className="flex items-center gap-3 pl-3 border-l border-stone-200">
                <span
                  className="hidden md:inline text-xs text-stone-500 max-w-[170px] truncate"
                  title={userEmail}
                >
                  {userEmail}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-stone-300 text-stone-700 hover:bg-stone-100 hover:text-stone-950 transition text-xs font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sair</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 pl-3 border-l border-stone-200">
                <Link
                  href="/login"
                  className="inline-flex items-center px-3 py-1.5 rounded border border-stone-300 text-stone-800 hover:bg-stone-100 transition text-xs font-medium"
                >
                  Entrar
                </Link>
                <Link
                  href="/cadastro"
                  className="inline-flex items-center px-3 py-1.5 rounded bg-brand-700 hover:bg-brand-800 text-white transition text-xs font-medium"
                >
                  Criar conta
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
