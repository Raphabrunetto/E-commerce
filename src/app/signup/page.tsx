"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (error) throw error;
      setMessage("Cadastro feito! Faça login para continuar.");
      router.push("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-slate-200 shadow-xl shadow-black/20">
        <h1 className="text-xl font-semibold text-slate-50">Criar conta</h1>
        <p className="text-sm text-slate-300">Cadastre e depois faça login. Role padrão: buyer.</p>
        <form onSubmit={onSubmit} className="mt-4 space-y-3 text-sm">
          <div>
            <label className="text-slate-300">Nome</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="text-slate-300">E-mail</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="text-slate-300">Senha</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-indigo-500/20 transition"
          >
            {loading ? "Enviando..." : "Criar conta"}
          </button>
          <p className="text-xs text-slate-400">
            Já tem conta? <a href="/login" className="text-indigo-200 underline">Entrar</a>
          </p>
          {message && <p className="text-emerald-300">{message}</p>}
          {error && <p className="text-amber-300">{error}</p>}
        </form>
      </div>
    </div>
  );
}
