"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [errorMsg, setErrorMsg] = useState(() =>
    searchParams.get("error") === "credenciais"
      ? "Email ou senha incorretos."
      : ""
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Limpa dados do antigo modo demo que ficavam guardados no navegador.
    try {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith("pcp-local-")) window.localStorage.removeItem(key);
      }
    } catch {
      /* ignore */
    }
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");

    if (!email || !password) {
      setErrorMsg("Preencha email e senha.");
      return;
    }

    setLoading(true);
    setErrorMsg("");

    try {
      const supabase = createClient();
      if (!supabase) {
        setErrorMsg("Supabase não configurado. Configure as variáveis de ambiente.");
        setLoading(false);
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setErrorMsg(
          error.message === "Invalid login credentials"
            ? "Email ou senha incorretos."
            : error.message
        );
        setLoading(false);
        return;
      }

      router.refresh();
      router.push("/dashboard");
    } catch {
      setErrorMsg("Não foi possível entrar. Tente de novo.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div>
        <label
          htmlFor="email"
          className="block text-sm font-medium text-slate-700 mb-1"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 py-1 text-sm"
        />
      </div>
      <div>
        <div className="flex items-center justify-between mb-1">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-700"
          >
            Senha
          </label>
          <Link
            href="/esqueci-senha"
            className="text-xs text-[#1B4F72] hover:underline"
          >
            Esqueci minha senha
          </Link>
        </div>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 py-1 text-sm"
        />
      </div>
      {errorMsg ? (
        <p className="text-sm text-red-500">{errorMsg}</p>
      ) : null}
      <button
        type="submit"
        disabled={loading}
        className="w-full h-9 rounded-md bg-[#1B4F72] text-white text-sm font-medium hover:bg-[#2E86C1] disabled:opacity-60"
      >
        {loading ? "Entrando…" : "Entrar"}
      </button>
      <p className="mt-3 text-xs text-slate-500 text-center">
        <span className="text-slate-400">
          Use o e-mail e a senha cadastrados em Configurações → Usuários.
        </span>
      </p>
    </form>
  );
}
