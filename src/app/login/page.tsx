"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isStaffRole, obterRoleUsuario } from "@/lib/auth-role";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect");

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (senha.length < 8) {
      setErro("A senha deve ter pelo menos 8 caracteres.");
      return;
    }

    setCarregando(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: senha,
      });

      if (error) {
        if (error.message.toLowerCase().includes("invalid login credentials")) {
          setErro("E-mail ou senha incorretos. Verifique os dados informados.");
        } else if (error.message.toLowerCase().includes("email not confirmed")) {
          setErro("Confirme seu endereço de e-mail antes de entrar.");
        } else {
          setErro(`Não foi possível entrar: ${error.message}`);
        }
        return;
      }

      const role = await obterRoleUsuario(supabase, data.user);
      const staff = isStaffRole(role);

      let destino = staff ? "/recepcao" : "/leitor";
      if (redirectParam) {
        const isRedirectStaff =
          redirectParam.startsWith("/recepcao") || redirectParam.startsWith("/relatorios");
        if (staff || !isRedirectStaff) {
          destino = redirectParam;
        }
      }

      router.push(destino);
      router.refresh();
    } catch {
      setErro("Não foi possível conectar ao serviço de autenticação.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="max-w-sm mx-auto mt-8 sm:mt-12 bg-white border border-stone-200 rounded-md p-6 sm:p-8">
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-stone-950">Entrar</h1>
        <p className="text-sm text-stone-600 mt-1">
          Acesse sua conta de leitor ou a área administrativa da biblioteca.
        </p>
      </div>

      {erro && (
        <div
          role="alert"
          className="mb-5 p-3 rounded border border-stone-200 border-l-4 border-l-red-700 bg-stone-50 text-stone-800 text-xs flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{erro}</span>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-xs font-medium text-stone-700 mb-1.5">
            E-mail
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@exemplo.com"
            className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900 placeholder:text-stone-400"
          />
        </div>

        <div>
          <label htmlFor="senha" className="block text-xs font-medium text-stone-700 mb-1.5">
            Senha
          </label>
          <input
            id="senha"
            type="password"
            required
            minLength={8}
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Mínimo de 8 caracteres"
            className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900 placeholder:text-stone-400"
          />
        </div>

        <button
          type="submit"
          disabled={carregando}
          className="w-full inline-flex items-center justify-center gap-2 bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-medium py-2.5 rounded-md text-sm transition"
        >
          {carregando && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>{carregando ? "Entrando..." : "Entrar"}</span>
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-stone-200 text-center text-xs text-stone-600">
        Quer pedir livros emprestados e ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-medium text-brand-700 hover:underline">
          Criar conta de leitor
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-sm mx-auto mt-12 bg-white border border-stone-200 rounded-md p-8 text-center text-sm text-stone-500">
          Carregando...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
