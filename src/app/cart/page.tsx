"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import clsx from "clsx";
import { useCart } from "@/lib/cart";

type Product = {
  id: string;
  title: string;
  price_cents: number;
  original_price_cents: number | null;
  stock: number;
  slug: string;
  product_images: { url: string; sort_order: number | null }[];
};

type CartProduct = Product & { image?: string | null };

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function normalizePostalCode(value: string) {
  return value.replace(/\D/g, "");
}

function getCarrierLogo(service: string) {
  const name = service.toLowerCase();
  if (name.includes("loggi")) return "/logos/loggi.png";
  if (name.includes("jadlog")) return "/logos/jadlog.png";
  if (name.includes("sedex")) return "/logos/sedex.png";
  if (name.includes("pac")) return "/logos/pac-correios-logo.png";
  if (name.includes("correios")) return "/logos/pac-correios-logo.png";
  if (name.includes("total")) return "/logos/logo_total-express.jpg";
  if (name.includes("j&t") || name.includes("jt")) return "/logos/logo_J&T.jpg";
  return null;
}

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart, totalItems } = useCart();
  const [products, setProducts] = useState<Record<string, CartProduct>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shippingPostalCode, setShippingPostalCode] = useState("");
  const [shippingQuotes, setShippingQuotes] = useState<
    { priceCents: number; service: string; serviceCode?: string; deliveryDays: number | null }[]
  >([]);
  const [shippingQuote, setShippingQuote] = useState<{
    priceCents: number;
    service: string;
    serviceCode?: string;
    deliveryDays: number | null;
  } | null>(null);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProducts = async () => {
      if (items.length === 0) {
        setProducts({});
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const entries = await Promise.all(
          items.map(async (item) => {
            const res = await fetch(`/api/products/${item.productId}`);
            if (!res.ok) return null;
            const data = (await res.json()) as { product?: Product };
            if (!data.product) return null;
            const images = (data.product.product_images ?? []).slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
            return {
              ...data.product,
              image: images[0]?.url ?? null,
            } as CartProduct;
          })
        );
        const map: Record<string, CartProduct> = {};
        for (const entry of entries) {
          if (entry) map[entry.id] = entry;
        }
        setProducts(map);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao carregar itens do carrinho");
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, [items]);

  useEffect(() => {
    setShippingQuote(null);
    setShippingError(null);
    setShippingQuotes([]);
  }, [shippingPostalCode, items]);

  const summary = useMemo(() => {
    let totalCents = 0;
    let missingCount = 0;
    items.forEach((item) => {
      const product = products[item.productId];
      if (!product) {
        missingCount += item.quantity;
        return;
      }
      totalCents += product.price_cents * item.quantity;
    });
    return { totalCents, missingCount };
  }, [items, products]);

  const estimatedTotal = summary.totalCents + (shippingQuote?.priceCents ?? 0);

  const handleShippingQuote = async () => {
    const cep = normalizePostalCode(shippingPostalCode);
    if (cep.length !== 8) {
      setShippingError("Informe um CEP valido para calcular o frete.");
      return;
    }
    if (items.length === 0) {
      setShippingError("Adicione itens ao carrinho para calcular o frete.");
      return;
    }
    setShippingLoading(true);
    setShippingError(null);
    try {
      const res = await fetch("/api/shipping/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postalCode: cep,
          items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Falha ao calcular frete.");
      }
      const data = (await res.json()) as {
        quotes: { priceCents: number; service: string; serviceCode?: string; deliveryDays: number | null }[];
      };
      const list = data.quotes ?? [];
      const preferred =
        list.find((quote) => quote.service.toLowerCase().includes("loggi")) ?? list[0] ?? null;
      setShippingQuotes(list);
      setShippingQuote(preferred);
    } catch (err) {
      setShippingError(err instanceof Error ? err.message : "Erro ao calcular frete.");
    } finally {
      setShippingLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-50">Carrinho</h1>
          <p className="text-sm text-slate-300">
            Revise os itens antes de finalizar o Pix.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/#catalogo"
            className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 hover:border-white/30 hover:bg-white/10"
          >
            Continuar comprando
          </Link>
          <Link
            href="/checkout"
            className={clsx(
              "rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 px-4 py-2 text-sm font-semibold text-slate-900",
              items.length === 0 && "opacity-60 pointer-events-none"
            )}
          >
            Ir para checkout
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-slate-300">
          <ShoppingCart className="mx-auto mb-3" size={32} />
          Seu carrinho esta vazio.
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="space-y-6">
            {loading && <p className="text-slate-300">Carregando itens...</p>}
            {error && <p className="text-amber-300">{error}</p>}
            {items.map((item) => {
              const product = products[item.productId];
              const unitPrice = product ? formatPrice(product.price_cents) : null;
              const subtotalPrice = product ? formatPrice(product.price_cents * item.quantity) : null;
              return (
                <div
                  key={item.productId}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5 text-slate-200"
                >
                  <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
                    <div className="relative h-32 w-full overflow-hidden rounded-xl bg-slate-900/60 sm:h-32 sm:w-40">
                      {product?.image ? (
                        <Image src={product.image} alt={product.title} fill className="object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-slate-500">
                          Sem imagem
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-[180px] flex-1">
                          <Link
                            href={product ? `/products/${product.slug}` : "/#catalogo"}
                            className="text-lg font-semibold text-slate-50 hover:text-white"
                          >
                            {product?.title ?? "Produto indisponivel"}
                          </Link>
                          {!product && (
                            <div className="mt-1 text-sm text-slate-300">
                              Remova este item do carrinho.
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-slate-400">Preco unitario</div>
                          <div className="text-base font-semibold text-slate-50">
                            {unitPrice ?? "--"}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/60 px-3 py-2">
                            <button
                              onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                              className="rounded-full border border-white/10 p-1 text-slate-200 hover:border-white/30"
                            >
                              <Minus size={14} />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={50}
                              value={item.quantity}
                              onChange={(event) => updateQuantity(item.productId, Number(event.target.value))}
                              className="w-12 bg-transparent text-center text-sm text-slate-100 focus:outline-none"
                            />
                            <button
                              onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                              className="rounded-full border border-white/10 p-1 text-slate-200 hover:border-white/30"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                          {product?.stock === 0 && (
                            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs text-amber-200">
                              Esgotado
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="text-xs text-slate-400">Subtotal</div>
                            <div className="text-base font-semibold text-slate-50">
                              {subtotalPrice ?? "--"}
                            </div>
                          </div>
                          <button
                            onClick={() => removeItem(item.productId)}
                            className="inline-flex items-center gap-1 rounded-full border border-white/10 px-3 py-1 text-xs text-amber-200 hover:border-white/30"
                          >
                            <Trash2 size={14} />
                            Remover
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 text-slate-200">
            <div className="flex items-center justify-between gap-3">
              <div className="text-lg font-semibold text-slate-50">Resumo</div>
              <span className="rounded-full border border-white/10 bg-slate-900/60 px-3 py-1 text-xs text-slate-200">
                {totalItems} {totalItems === 1 ? "item" : "itens"}
              </span>
            </div>
            <div className="mt-5 space-y-4 text-sm text-slate-300">
              <div className="flex items-center justify-between">
                <span>Subtotal</span>
                <span className="text-base font-semibold text-slate-50">
                  {formatPrice(summary.totalCents)}
                </span>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
                <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Simular frete</div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    value={shippingPostalCode}
                    onChange={(event) => setShippingPostalCode(event.target.value)}
                    placeholder="CEP"
                    className="flex-1 rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2.5 text-sm text-slate-100 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleShippingQuote}
                    disabled={shippingLoading}
                    className={clsx(
                      "rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 px-4 py-2 text-sm font-semibold text-slate-900",
                      shippingLoading && "opacity-60"
                    )}
                  >
                    {shippingLoading ? "Calculando..." : "Calcular"}
                  </button>
                </div>
                {shippingQuotes.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {shippingQuotes.map((quote, index) => {
                      const logo = getCarrierLogo(quote.service);
                      const isSelected = shippingQuote?.serviceCode
                        ? shippingQuote.serviceCode === quote.serviceCode
                        : shippingQuote?.service === quote.service &&
                          shippingQuote?.priceCents === quote.priceCents;
                      return (
                        <label
                          key={`${quote.service}-${quote.serviceCode ?? index}`}
                          className={clsx(
                            "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm text-slate-200 transition",
                            isSelected
                              ? "border-emerald-500/40 bg-emerald-500/10"
                              : "border-white/10 bg-slate-900/60 hover:border-white/20"
                          )}
                        >
                          <span className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="shippingQuoteCart"
                              checked={isSelected}
                              onChange={() => setShippingQuote(quote)}
                            />
                            {logo ? (
                              <div className="relative h-9 w-9 overflow-hidden rounded-lg border border-white/10 bg-white/10">
                                <Image src={logo} alt={quote.service} fill className="object-cover" />
                              </div>
                            ) : (
                              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-semibold text-emerald-200">
                                {quote.service.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                            <span>
                              <span className="text-sm font-semibold text-slate-50">{quote.service}</span>
                              <span className="block text-xs text-slate-400">
                                {quote.deliveryDays ? `${quote.deliveryDays} dia(s)` : "Prazo a confirmar"}
                              </span>
                            </span>
                          </span>
                          <span className="text-sm font-semibold text-slate-50">
                            {formatPrice(quote.priceCents)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
                {shippingError && <p className="mt-3 text-xs text-amber-200">{shippingError}</p>}
              </div>
              {shippingQuote && (
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-300">
                  <span>Total com frete</span>
                  <span className="text-base font-semibold text-slate-50">
                    {formatPrice(estimatedTotal)}
                  </span>
                </div>
              )}
              {summary.missingCount > 0 && (
                <div className="text-xs text-amber-200">
                  Existem itens indisponiveis. Remova antes de finalizar.
                </div>
              )}
            </div>
            <div className="mt-6 flex flex-col gap-3">
              <Link
                href="/checkout"
                className={clsx(
                  "rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 px-4 py-2 text-center text-sm font-semibold text-slate-900",
                  items.length === 0 && "opacity-60 pointer-events-none"
                )}
              >
                Finalizar compra
              </Link>
              <button
                onClick={clearCart}
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 hover:border-white/30"
              >
                Limpar carrinho
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

