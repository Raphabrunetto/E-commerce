"use client";

import Link from "next/link";
import { ArrowLeft, Instagram, MessageCircle, X } from "lucide-react";

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
const whatsappLink = whatsappNumber
  ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
      "Ola! Vim pelo site e preciso de ajuda com um pedido."
    )}`
  : null;

export default function SupportPage() {
  return (
    <div className="min-h-screen bg-[#06050b] text-slate-100">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-12 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-[140px]" />
          <div className="absolute right-0 top-0 h-96 w-96 rounded-full bg-indigo-500/20 blur-[160px]" />
          <div className="absolute left-1/2 top-24 h-64 w-96 -translate-x-1/2 rounded-full bg-cyan-500/15 blur-[140px]" />
        </div>

        <div className="relative border-b border-white/10">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
            <Link
              href="/#catalogo"
              className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white"
            >
              <ArrowLeft size={16} />
              Voltar ao catalogo
            </Link>
            <span className="text-xs uppercase tracking-[0.35em] text-slate-400">Suporte</span>
            <Link
              href="/#catalogo"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-300 hover:border-white/30 hover:text-white"
              aria-label="Fechar"
            >
              <X size={16} />
            </Link>
          </div>
        </div>

        <div className="relative mx-auto flex max-w-6xl flex-col gap-10 px-6 py-14">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-4xl font-semibold text-white sm:text-5xl">
              <span className="bg-gradient-to-r from-fuchsia-400 via-purple-300 to-cyan-300 bg-clip-text text-transparent">
                Fale com a gente
              </span>
            </h1>
            <p className="mt-4 text-sm text-slate-300 sm:text-base">
              Precisa de ajuda com um produto, pedido ou entrega? Fale com a loja por uma das opcoes abaixo.
              Respondemos rapido pelo WhatsApp e pelo Instagram.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl border border-emerald-500/10 bg-[#0b0c14] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
              <div className="flex items-center gap-3 text-xs uppercase tracking-[0.3em] text-emerald-200">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-200">
                  <MessageCircle size={18} />
                </span>
                WhatsApp
              </div>
              <h2 className="mt-4 text-lg font-semibold text-white">Atendimento direto</h2>
              <p className="mt-2 text-sm text-slate-400">
                Para tirar duvidas, negociar e fechar pedido com mais rapidez.
              </p>
              {whatsappLink ? (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/30"
                >
                  <MessageCircle size={18} />
                  Falar no WhatsApp
                </a>
              ) : (
                <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-300">
                  WhatsApp nao configurado
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-fuchsia-500/10 bg-[#0b0c14] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
              <div className="flex items-center gap-3 text-xs uppercase tracking-[0.3em] text-fuchsia-200">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-fuchsia-500/20 text-fuchsia-200">
                  <Instagram size={18} />
                </span>
                Instagram
              </div>
              <h2 className="mt-4 text-lg font-semibold text-white">Fale com a loja</h2>
              <p className="mt-2 text-sm text-slate-400">
                Veja novidades, estoque e mande mensagem no direct.
              </p>
              <a
                href="https://www.instagram.com/compreinojn"
                target="_blank"
                rel="noreferrer"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-4 py-3 text-sm font-semibold text-slate-900"
              >
                <Instagram size={18} />
                Abrir Instagram
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
