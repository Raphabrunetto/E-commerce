"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Flame,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";
import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { Rock_Salt } from "next/font/google";

const graffiti = Rock_Salt({ weight: "400", subsets: ["latin"] });

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
const whatsappLink = whatsappNumber
  ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
      "Ola! Vim pelo site da CompreiNoJN e quero saber mais sobre os produtos."
    )}`
  : null;

const perks = [
  { title: "Atendimento direto", desc: "Fale rapido no WhatsApp para tirar duvidas e fechar pedido." },
  { title: "Retirada/Envio", desc: "Curitiba - PR e envios para todo o Brasil." },
  { title: "Catalogo atualizado", desc: "Estoque real, produtos ativos e esgotados visiveis." },
  { title: "Pagamento flexivel", desc: "Pix (principal) e acerto direto no WhatsApp." },
  { title: "Produtos verificados", desc: "Fotos reais, detalhes claros e preco fechado." },
  { title: "Entrega rapida", desc: "Frete calculado no checkout com opcoes de envio." },
];

type Product = {
  id: string;
  title: string;
  description: string | null;
  price_cents: number;
  original_price_cents: number | null;
  condition: "new" | "used";
  category: string | null;
  stock: number;
  is_active: boolean;
  slug: string;
  product_images?: { url: string | null; sort_order: number | null }[];
};

type DealsState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "loaded"; products: Product[] }
  | { status: "error"; message: string };

type CatalogState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "loaded"; products: Product[] }
  | { status: "error"; message: string };

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function getDiscountPercent(price: number, original: number | null): number {
  if (!original || original <= 0 || original <= price) return 0;
  return Math.round(((original - price) / original) * 100);
}

function getSavings(price: number, original: number | null): number {
  if (!original || original <= price) return 0;
  return original - price;
}

function sortProductsForDeals(a: Product, b: Product) {
  const discountA = getDiscountPercent(a.price_cents, a.original_price_cents);
  const discountB = getDiscountPercent(b.price_cents, b.original_price_cents);
  if (discountA !== discountB) return discountB - discountA;
  if (a.price_cents !== b.price_cents) return a.price_cents - b.price_cents;
  const savingsA = getSavings(a.price_cents, a.original_price_cents);
  const savingsB = getSavings(b.price_cents, b.original_price_cents);
  return savingsB - savingsA;
}

export default function HomePage() {
  const [dealsState, setDealsState] = useState<DealsState>({ status: "idle" });
  const [catalogState, setCatalogState] = useState<CatalogState>({ status: "idle" });
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [quickFilter, setQuickFilter] = useState<"all" | "used" | "promo">("all");
  const dealsRef = useRef<HTMLDivElement | null>(null);
  const [dealsScroll, setDealsScroll] = useState({ atStart: true, atEnd: false });

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (category.trim()) params.set("category", category.trim());
    if (minPrice.trim()) params.set("minPrice", minPrice.trim());
    if (maxPrice.trim()) params.set("maxPrice", maxPrice.trim());
    params.set("limit", "48");
    return params.toString();
  }, [q, category, minPrice, maxPrice]);

  useEffect(() => {
    const controller = new AbortController();
    async function fetchDeals() {
      setDealsState({ status: "loading" });
      try {
        const res = await fetch("/api/products?limit=20", { signal: controller.signal });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? "Falha ao carregar produtos");
        }
        const data = (await res.json()) as { products: Product[] };
        setDealsState({ status: "loaded", products: data.products ?? [] });
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        setDealsState({
          status: "error",
          message: error instanceof Error ? error.message : "Erro inesperado",
        });
      }
    }
    fetchDeals();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function fetchCatalog() {
      setCatalogState({ status: "loading" });
      try {
        const res = await fetch(`/api/products?${queryString}`, { signal: controller.signal });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? "Falha ao carregar produtos");
        }
        const data = (await res.json()) as { products: Product[] };
        setCatalogState({ status: "loaded", products: data.products ?? [] });
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        setCatalogState({
          status: "error",
          message: error instanceof Error ? error.message : "Erro inesperado",
        });
      }
    }
    fetchCatalog();
    return () => controller.abort();
  }, [queryString]);

  const deals = useMemo(() => {
    if (dealsState.status !== "loaded") return [];
    return [...dealsState.products].sort(sortProductsForDeals).slice(0, 12);
  }, [dealsState]);

  const hasDeals = dealsState.status === "loaded" && deals.length > 0;

  const productsToShow = useMemo(() => {
    if (catalogState.status !== "loaded") return [];
    let list = catalogState.products;
    if (quickFilter === "used") {
      list = list.filter((product) => product.condition === "used");
    } else if (quickFilter === "promo") {
      list = list.filter(
        (product) =>
          product.original_price_cents !== null && product.original_price_cents > product.price_cents
      );
    }
    return list;
  }, [catalogState, quickFilter]);

  const hasFilters = Boolean(q || category || minPrice || maxPrice) || quickFilter !== "all";

  useEffect(() => {
    if (!hasDeals) {
      setDealsScroll({ atStart: true, atEnd: true });
      return;
    }

    const container = dealsRef.current;
    if (!container) return;

    const updateScroll = () => {
      const { scrollLeft, scrollWidth, clientWidth } = container;
      setDealsScroll({
        atStart: scrollLeft <= 8,
        atEnd: scrollLeft + clientWidth >= scrollWidth - 8,
      });
    };

    updateScroll();
    container.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll);

    return () => {
      container.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, [hasDeals]);

  const scrollDeals = (direction: "left" | "right") => {
    const container = dealsRef.current;
    if (!container) return;
    const delta = Math.max(280, Math.round(container.clientWidth * 0.6));
    container.scrollBy({
      left: direction === "left" ? -delta : delta,
      behavior: "smooth",
    });
  };

  return (
    <div className="relative min-h-screen bg-[#06050b] text-slate-100">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-[140px]" />
        <div className="absolute right-0 top-0 h-96 w-96 rounded-full bg-cyan-500/20 blur-[160px]" />
        <div className="absolute left-1/2 top-20 h-64 w-96 -translate-x-1/2 rounded-full bg-indigo-500/20 blur-[150px]" />
      </div>

      <header className="relative z-10 border-b border-white/5 bg-[#06050b]/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-baseline gap-4">
            <div
              className={`${graffiti.className} text-2xl leading-none text-[#9b26d8] drop-shadow-[0_6px_22px_rgba(155,38,216,0.45)]`}
            >
              CompreinoJN
            </div>
            <nav className="hidden items-center gap-5 text-xs font-semibold uppercase tracking-[0.12em] text-slate-200 md:flex">
              <a className="hover:text-white" href="#catalogo">
                Catalogo
              </a>
              <span className="text-white/20">|</span>
              <a className="hover:text-white" href="#promocoes">
                Promocoes
              </a>
              <span className="text-white/20">|</span>
              <a className="hover:text-white" href="/dashboard">
                Dashboard
              </a>
              <span className="text-white/20">|</span>
              <a
                className="hover:text-white"
                href="https://www.instagram.com/compreinojn"
                target="_blank"
                rel="noreferrer"
              >
                Instagram
              </a>
            </nav>
          </div>
          {whatsappLink ? (
            <a
              href={whatsappLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-4 py-2 text-sm font-semibold text-slate-900 shadow-md shadow-fuchsia-500/30 transition hover:shadow-fuchsia-500/50"
            >
              WhatsApp
              <ArrowRight size={16} />
            </a>
          ) : null}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-12">
        <section className="grid gap-10 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="flex h-full flex-col gap-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-100">
              <BadgeCheck size={14} />
              JN Store | Curitiba/BR
            </div>
            <div className="space-y-4">
              <h1 className="text-4xl font-semibold text-slate-50 sm:text-5xl md:text-6xl">
                Catalogo gamer com entrega rapida e atendimento direto
              </h1>
              <p className="max-w-xl text-sm text-slate-300 sm:text-base">
                Promocoes girando no carrossel, filtros rapidos e produtos novos ou usados no mesmo lugar.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#catalogo"
                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-6 py-3 text-sm font-semibold text-slate-900 shadow-lg shadow-fuchsia-500/30 transition hover:shadow-fuchsia-500/50"
              >
                Abrir catalogo
                <ArrowRight size={16} />
              </a>
              <a
                href="#promocoes"
                className="flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-slate-100 transition hover:border-white/40 hover:bg-white/10"
              >
                Ver promocoes
                <Flame size={16} />
              </a>
              {whatsappLink ? (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-slate-100 transition hover:border-white/40 hover:bg-white/10"
                >
                  Falar no WhatsApp
                  <MessageCircle size={16} />
                </a>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-sm text-slate-300 lg:mt-auto">
              <span className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                <ShieldCheck size={16} />
                Loja verificada
              </span>
              <span className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                <Zap size={16} />
                Envio rapido
              </span>
              <span className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                <Sparkles size={16} />
                Produtos selecionados
              </span>
            </div>
          </div>

            <div className="grid gap-4">
              <div className="rounded-3xl border border-white/10 bg-[#0b0c14] p-6 shadow-[0_20px_80px_-40px_rgba(0,0,0,0.7)]">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <ShieldCheck size={16} className="text-indigo-200" />
                  Produtos verificados
                </div>
              <p className="mt-3 text-sm text-slate-400">
                Cada produto tem fotos, descricao, estoque e preco. Atendimento rapido para combinar entrega.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-300">
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Catalogo aberto</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Atendimento direto</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Estoque real</span>
              </div>
            </div>

              <div className="rounded-3xl border border-white/10 bg-[#0b0c14] p-6 shadow-[0_20px_80px_-40px_rgba(0,0,0,0.7)]">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <Zap size={16} className="text-indigo-200" />
                  Pagamento e entrega
                </div>
              <p className="mt-3 text-sm text-slate-400">
                Pix principal, com opcao de acerto no WhatsApp. Frete calculado no checkout.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-300">
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Pix rapido</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Entrega Brasil</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Retirada Curitiba</span>
              </div>
            </div>
          </div>
        </section>

        <section id="promocoes" className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-fuchsia-100">
                <Flame size={14} />
                Super ofertas de hoje
              </div>
              <h2 className="mt-3 text-2xl font-semibold text-white sm:text-3xl">
                Descontos fortes e precos baixos em destaque
              </h2>
              <p className="mt-2 max-w-xl text-sm text-slate-400">
                Os itens aparecem em ordem de maior desconto ou menor valor, com glow e destaque.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs uppercase tracking-[0.2em] text-slate-400">Arraste para o lado</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollDeals("left")}
                  disabled={!hasDeals || dealsScroll.atStart}
                  className={clsx(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/30 hover:bg-white/10",
                    (!hasDeals || dealsScroll.atStart) && "pointer-events-none opacity-40"
                  )}
                  aria-label="Voltar promocoes"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollDeals("right")}
                  disabled={!hasDeals || dealsScroll.atEnd}
                  className={clsx(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/30 hover:bg-white/10",
                    (!hasDeals || dealsScroll.atEnd) && "pointer-events-none opacity-40"
                  )}
                  aria-label="Avancar promocoes"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              <Link
                href="#catalogo"
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:border-white/30 hover:bg-white/10"
              >
                Abrir catalogo
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          <div className="relative mt-8 rounded-[36px] border border-white/10 bg-[#0b0c14]/80 p-6 sm:p-8">
            <div className="pointer-events-none absolute inset-0 -z-10 rounded-[36px] bg-gradient-to-r from-fuchsia-500/20 via-transparent to-cyan-400/20 blur-2xl" />

            {dealsState.status === "loading" && (
              <p className="text-sm text-slate-300">Carregando ofertas...</p>
            )}
            {dealsState.status === "error" && (
              <p className="text-sm text-amber-300">Erro ao carregar ofertas: {dealsState.message}</p>
            )}
            {dealsState.status === "loaded" && deals.length === 0 && (
              <p className="text-sm text-slate-300">Nenhuma oferta disponivel agora.</p>
            )}

            {dealsState.status === "loaded" && deals.length > 0 && (
              <div className="relative overflow-hidden">
                <div className="pointer-events-none absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-[#0b0c14] to-transparent" />
                <div className="pointer-events-none absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-[#0b0c14] to-transparent" />

                <div
                  ref={dealsRef}
                  className="scrollbar-hidden flex w-max gap-6 overflow-x-auto pb-8 pt-3 pr-6 snap-x snap-mandatory"
                >
                  {deals.map((product, index) => {
                    const sortedImages = [...(product.product_images ?? [])].sort(
                      (a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999)
                    );
                    const preview = sortedImages.find((img) => img.url)?.url ?? null;
                    const discountPercent = getDiscountPercent(
                      product.price_cents,
                      product.original_price_cents
                    );
                    const savings = getSavings(product.price_cents, product.original_price_cents);
                    const isFeatured = index === 0;

                    return (
                      <div
                        key={product.id}
                        className={clsx(
                          "deal-card group flex h-full w-[260px] flex-col rounded-3xl p-4 snap-start sm:w-[320px]",
                          isFeatured && "deal-card-featured deal-float w-[300px] sm:w-[380px]"
                        )}
                      >
                        <Link href={`/products/${product.slug}`} className="block">
                          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[22px] bg-slate-900/70">
                            {preview ? (
                              <Image
                                src={preview}
                                alt={product.title}
                                fill
                                className="object-cover transition duration-500 group-hover:scale-105"
                                sizes="(max-width: 768px) 80vw, (max-width: 1200px) 40vw, 320px"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-xs text-slate-500">
                                Sem imagem
                              </div>
                            )}
                            <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-100">
                              <span className="rounded-full bg-black/60 px-3 py-1">
                                {product.condition === "used" ? "Usado" : "Novo"}
                              </span>
                              <span
                                className={clsx(
                                  "deal-badge",
                                  discountPercent > 0 ? "" : "deal-badge--soft"
                                )}
                              >
                                <Flame size={12} />
                                {discountPercent > 0 ? `-${discountPercent}% OFF` : "Preco baixo"}
                              </span>
                            </div>
                            <div className="absolute bottom-3 left-3">
                              <span className="rounded-full bg-black/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-100">
                                {product.category ?? "Geral"}
                              </span>
                            </div>
                            {isFeatured && (
                              <div className="absolute bottom-3 right-3">
                                <span className="deal-ribbon">Destaque</span>
                              </div>
                            )}
                          </div>
                        </Link>

                        <div className="mt-4 flex flex-1 flex-col">
                          <Link href={`/products/${product.slug}`} className="block">
                            <h3 className="text-base font-semibold text-white transition group-hover:text-fuchsia-200">
                              {product.title}
                            </h3>
                          </Link>
                          <p className="mt-2 text-xs text-slate-400 line-clamp-2">
                            {product.description ?? "Sem descricao"}
                          </p>
                          <div className="mt-auto flex items-end justify-between gap-4 pt-4">
                            <div>
                              <div className="text-lg font-semibold text-white">
                                {formatPrice(product.price_cents)}
                              </div>
                              {discountPercent > 0 && product.original_price_cents ? (
                                <>
                                  <div className="mt-1 text-xs text-emerald-300">
                                    Economize {formatPrice(savings)}
                                  </div>
                                  <div className="text-xs text-slate-500 line-through">
                                    {formatPrice(product.original_price_cents)}
                                  </div>
                                </>
                              ) : (
                                <div className="mt-1 text-xs text-slate-500">
                                  {product.stock > 0 ? `${product.stock} em estoque` : "Esgotado"}
                                </div>
                              )}
                            </div>
                            <Link
                              href={`/products/${product.slug}`}
                              className="rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-4 py-2 text-xs font-semibold text-slate-900 transition hover:shadow-lg hover:shadow-fuchsia-500/40"
                            >
                              Ver
                            </Link>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        <section id="catalogo" className="mt-16">
          <div className="relative overflow-hidden rounded-[36px] border border-white/10 bg-[#0b0c14]/80 p-6 sm:p-8">
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute -left-24 top-6 h-64 w-64 rounded-full bg-emerald-500/10 blur-[140px]" />
              <div className="absolute right-0 top-0 h-72 w-72 rounded-full bg-cyan-500/15 blur-[160px]" />
              <div className="absolute left-1/2 bottom-0 h-64 w-80 -translate-x-1/2 rounded-full bg-fuchsia-500/10 blur-[160px]" />
            </div>

            <div className="relative">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-100">
                    <Sparkles size={14} />
                    Catalogo aberto
                  </div>
                  <h2 className="mt-3 text-2xl font-semibold text-white sm:text-3xl">
                    Seu catalogo completo ja esta aqui
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm text-slate-300">
                    Busque por nome, filtre por categoria, faixa de preco e descubra novos itens sem sair da landing.
                  </p>
                </div>
                <span className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs uppercase tracking-[0.2em] text-slate-300">
                  {catalogState.status === "loaded"
                    ? `${productsToShow.length} itens`
                    : catalogState.status === "error"
                      ? "Erro"
                      : "Carregando"}
                </span>
              </div>

              <div className="mt-6 grid gap-3 lg:grid-cols-[1.2fr_0.8fr_0.8fr_auto]">
                <label className="flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3">
                  <Search size={16} className="text-emerald-200" />
                  <input
                    value={q}
                    onChange={(event) => setQ(event.target.value)}
                    placeholder="Buscar por titulo ou descricao"
                    className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                  />
                </label>
                <input
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  placeholder="Categoria"
                  className="rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={minPrice}
                    onChange={(event) => setMinPrice(event.target.value)}
                    placeholder="Preco min"
                    inputMode="numeric"
                    className="rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                  />
                  <input
                    value={maxPrice}
                    onChange={(event) => setMaxPrice(event.target.value)}
                    placeholder="Preco max"
                    inputMode="numeric"
                    className="rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
                {hasFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQ("");
                      setCategory("");
                      setMinPrice("");
                      setMaxPrice("");
                      setQuickFilter("all");
                    }}
                    className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-100 transition hover:border-white/30 hover:bg-white/10"
                  >
                    <XCircle size={16} />
                    Limpar
                  </button>
                ) : (
                  <div className="hidden lg:block" />
                )}
              </div>

              <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setQuickFilter("all");
                    setCategory("");
                  }}
                  className={clsx(
                    "rounded-full border border-white/10 px-4 py-2 transition",
                    quickFilter === "all" && !category
                      ? "bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-900"
                      : "hover:border-white/30 hover:bg-white/10"
                  )}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("Teclados");
                    setQuickFilter("all");
                  }}
                  className={clsx(
                    "rounded-full border border-white/10 px-4 py-2 transition",
                    quickFilter === "all" && category === "Teclados"
                      ? "bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-900"
                      : "hover:border-white/30 hover:bg-white/10"
                  )}
                >
                  Teclados
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("Mouse");
                    setQuickFilter("all");
                  }}
                  className={clsx(
                    "rounded-full border border-white/10 px-4 py-2 transition",
                    quickFilter === "all" && category === "Mouse"
                      ? "bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-900"
                      : "hover:border-white/30 hover:bg-white/10"
                  )}
                >
                  Mouse
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("Audio");
                    setQuickFilter("all");
                  }}
                  className={clsx(
                    "rounded-full border border-white/10 px-4 py-2 transition",
                    quickFilter === "all" && category === "Audio"
                      ? "bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-900"
                      : "hover:border-white/30 hover:bg-white/10"
                  )}
                >
                  Audio
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("Monitores");
                    setQuickFilter("all");
                  }}
                  className={clsx(
                    "rounded-full border border-white/10 px-4 py-2 transition",
                    quickFilter === "all" && category === "Monitores"
                      ? "bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-900"
                      : "hover:border-white/30 hover:bg-white/10"
                  )}
                >
                  Monitores
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("Controles");
                    setQuickFilter("all");
                  }}
                  className={clsx(
                    "rounded-full border border-white/10 px-4 py-2 transition",
                    quickFilter === "all" && category === "Controles"
                      ? "bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-900"
                      : "hover:border-white/30 hover:bg-white/10"
                  )}
                >
                  Controles
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("PCs");
                    setQuickFilter("all");
                  }}
                  className={clsx(
                    "rounded-full border border-white/10 px-4 py-2 transition",
                    quickFilter === "all" && category === "PCs"
                      ? "bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-900"
                      : "hover:border-white/30 hover:bg-white/10"
                  )}
                >
                  PCs
                </button>
                <button
                  type="button"
                  onClick={() => setQuickFilter("used")}
                  className={clsx(
                    "rounded-full border border-white/10 px-4 py-2 transition",
                    quickFilter === "used"
                      ? "bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-900"
                      : "hover:border-white/30 hover:bg-white/10"
                  )}
                >
                  Usados
                </button>
                <button
                  type="button"
                  onClick={() => setQuickFilter("promo")}
                  className={clsx(
                    "rounded-full border border-white/10 px-4 py-2 transition",
                    quickFilter === "promo"
                      ? "bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-slate-900"
                      : "hover:border-white/30 hover:bg-white/10"
                  )}
                >
                  Promocoes
                </button>
              </div>
            </div>
          </div>

          <div className="mt-10">
            {catalogState.status === "loading" && (
              <p className="text-sm text-slate-300">Carregando produtos...</p>
            )}
            {catalogState.status === "error" && (
              <p className="text-sm text-amber-300">Erro ao carregar produtos: {catalogState.message}</p>
            )}
            {catalogState.status === "loaded" && productsToShow.length === 0 && (
              <p className="text-sm text-slate-300">Nenhum produto encontrado para os filtros atuais.</p>
            )}

            {catalogState.status === "loaded" && productsToShow.length > 0 && (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {productsToShow.map((product) => {
                  const sortedImages = [...(product.product_images ?? [])].sort(
                    (a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999)
                  );
                  const preview = sortedImages.find((img) => img.url)?.url ?? null;
                  const discountPercent = getDiscountPercent(
                    product.price_cents,
                    product.original_price_cents
                  );

                  return (
                    <div
                      key={product.id}
                      className="group overflow-hidden rounded-3xl border border-white/10 bg-[#0b0c14] shadow-[0_20px_60px_rgba(0,0,0,0.45)] transition hover:-translate-y-1 hover:border-white/20"
                    >
                      <Link href={`/products/${product.slug}`} className="block">
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900/70">
                          {preview ? (
                            <Image
                              src={preview}
                              alt={product.title}
                              fill
                              className="object-cover transition duration-500 group-hover:scale-105"
                              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-sm text-slate-500">
                              Sem imagem
                            </div>
                          )}
                          <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-100">
                            <span className="rounded-full bg-black/60 px-3 py-1">
                              {product.condition === "used" ? "Usado" : "Novo"}
                            </span>
                            {discountPercent > 0 && (
                              <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-emerald-200">
                                -{discountPercent}% OFF
                              </span>
                            )}
                          </div>
                          <div className="absolute bottom-4 left-4">
                            <span className="rounded-full bg-black/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-100">
                              {product.category ?? "Geral"}
                            </span>
                          </div>
                        </div>
                      </Link>

                      <div className="p-5">
                        <Link href={`/products/${product.slug}`} className="block">
                          <h3 className="text-lg font-semibold text-white transition group-hover:text-fuchsia-200">
                            {product.title}
                          </h3>
                        </Link>
                        <p className="mt-2 text-sm text-slate-400 line-clamp-2">
                          {product.description ?? "Sem descricao"}
                        </p>
                        <div className="mt-4 flex items-center justify-between gap-4">
                          <div>
                            <div className="text-lg font-semibold text-white">
                              {formatPrice(product.price_cents)}
                            </div>
                            {discountPercent > 0 && product.original_price_cents ? (
                              <div className="mt-1 text-xs text-emerald-300">
                                De {formatPrice(product.original_price_cents)}
                              </div>
                            ) : (
                              <div className="mt-1 text-xs text-slate-500">
                                {product.stock > 0 ? `${product.stock} em estoque` : "Esgotado"}
                              </div>
                            )}
                          </div>
                          <Link
                            href={`/products/${product.slug}`}
                            className="rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-4 py-2 text-xs font-semibold text-slate-900 transition hover:shadow-lg hover:shadow-fuchsia-500/40"
                          >
                            Ver
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="mt-12">
          <div className="text-xs uppercase tracking-[0.3em] text-slate-400">Beneficios</div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {perks.map((perk) => (
              <div key={perk.title} className="flex items-start gap-3 text-slate-300">
                <span className="mt-1 flex h-8 w-8 items-center justify-center rounded-full border border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-200">
                  <BadgeCheck size={16} />
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-100">{perk.title}</div>
                  <p className="mt-1 text-sm text-slate-400">{perk.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
