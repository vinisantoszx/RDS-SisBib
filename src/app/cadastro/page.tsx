"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function CadastroLeitorPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    nome: "",
    documento: "",
    data_nascimento: "",
    telefone: "",
    email: "",
    senha: "",
    confirmarSenha: "",
  });

  const [erro, setErro] = useState<string | null>(null);
  const [confirmacaoEmail, setConfirmacaoEmail] = useState(false);
  const [carregando, setCarregando] = useState(false);

  async function handleCadastro(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (
      !form.nome.trim() ||
      !form.documento.trim() ||
      !form.data_nascimento ||
      !form.telefone.trim() ||
      !form.email.trim()
    ) {
      setErro("Preencha todos os campos obrigatórios.");
      return;
    }

    if (form.senha.length < 8) {
      setErro("A senha deve ter pelo menos 8 caracteres.");
      return;
    }

    if (form.senha !== form.confirmarSenha) {
      setErro("As senhas informadas não coincidem.");
      return;
    }

    setCarregando(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.senha,
        options: {
          data: {
            role: "leitor",
            nome: form.nome.trim(),
            documento: form.documento.trim(),
            data_nascimento: form.data_nascimento,
            telefone: form.telefone.trim(),
          },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes("already registered")) {
          setErro("Este endereço de e-mail já está cadastrado. Tente entrar na sua conta.");
        } else {
          setErro(`Não foi possível concluir o cadastro: ${error.message}`);
        }
        return;
      }

      if (data.session) {
        router.push("/leitor");
        router.refresh();
        return;
      }

      // Quando a confirmação de e-mail estiver ativa no Supabase Auth
      setConfirmacaoEmail(true);
    } catch {
      setErro("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  if (confirmacaoEmail) {
    return (
      <div className="max-w-md mx-auto mt-8 bg-white border border-stone-200 rounded-md p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h1 className="text-lg font-semibold text-stone-950">Cadastro criado</h1>
            <p className="text-sm text-stone-600 mt-1">
              Enviamos um link de confirmação para{" "}
              <strong className="font-medium text-stone-900">{form.email}</strong>. Confirme seu
              e-mail para acessar sua conta e solicitar empréstimos.
            </p>
          </div>
        </div>

        <div className="pt-2">
          <Link
            href="/login"
            className="inline-flex items-center justify-center w-full bg-brand-700 hover:bg-brand-800 text-white font-medium py-2.5 rounded-md text-sm transition"
          >
            Ir para a tela de login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto mt-4 sm:mt-8 bg-white border border-stone-200 rounded-md p-6 sm:p-8">
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-stone-950">
          Criar conta de leitor
        </h1>
        <p className="text-sm text-stone-600 mt-1">
          Cadastre-se para gerar sua matrícula, acompanhar seus prazos e solicitar empréstimos na Biblioteca Municipal de Choró.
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

      <form onSubmit={handleCadastro} className="space-y-4">
        <div>
          <label htmlFor="nome" className="block text-xs font-medium text-stone-700 mb-1.5">
            Nome completo
          </label>
          <input
            id="nome"
            type="text"
            required
            autoComplete="name"
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
            placeholder="Seu nome completo"
            className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="documento" className="block text-xs font-medium text-stone-700 mb-1.5">
              Documento (CPF ou RG)
            </label>
            <input
              id="documento"
              type="text"
              required
              value={form.documento}
              onChange={(e) => setForm({ ...form, documento: e.target.value })}
              placeholder="000.000.000-00"
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
            />
          </div>

          <div>
            <label
              htmlFor="data_nascimento"
              className="block text-xs font-medium text-stone-700 mb-1.5"
            >
              Data de nascimento
            </label>
            <input
              id="data_nascimento"
              type="date"
              required
              value={form.data_nascimento}
              onChange={(e) => setForm({ ...form, data_nascimento: e.target.value })}
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="telefone" className="block text-xs font-medium text-stone-700 mb-1.5">
              Telefone / WhatsApp
            </label>
            <input
              id="telefone"
              type="tel"
              required
              autoComplete="tel"
              value={form.telefone}
              onChange={(e) => setForm({ ...form, telefone: e.target.value })}
              placeholder="(88) 99999-0000"
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-medium text-stone-700 mb-1.5">
              E-mail
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="voce@exemplo.com"
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="senha" className="block text-xs font-medium text-stone-700 mb-1.5">
              Senha
            </label>
            <input
              id="senha"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={form.senha}
              onChange={(e) => setForm({ ...form, senha: e.target.value })}
              placeholder="Mínimo 8 caracteres"
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
            />
          </div>

          <div>
            <label
              htmlFor="confirmarSenha"
              className="block text-xs font-medium text-stone-700 mb-1.5"
            >
              Confirmar senha
            </label>
            <input
              id="confirmarSenha"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={form.confirmarSenha}
              onChange={(e) => setForm({ ...form, confirmarSenha: e.target.value })}
              placeholder="Repita a senha"
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-md text-sm text-stone-900"
            />
          </div>
        </div>

        <p className="text-[11px] text-stone-500">
          Se você já tem cadastro presencial na biblioteca, informe o mesmo documento para vincular seu histórico automaticamente.
        </p>

        <button
          type="submit"
          disabled={carregando}
          className="w-full inline-flex items-center justify-center gap-2 bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-medium py-2.5 rounded-md text-sm transition"
        >
          {carregando && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>{carregando ? "Criando conta..." : "Criar conta"}</span>
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-stone-200 text-center text-xs text-stone-600">
        Já possui cadastro?{" "}
        <Link href="/login" className="font-medium text-brand-700 hover:underline">
          Entrar na sua conta
        </Link>
      </div>
    </div>
  );
}
