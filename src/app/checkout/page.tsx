"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Copy, CreditCard, QrCode } from "lucide-react";
import clsx from "clsx";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useCart } from "@/lib/cart";

type Product = {
  id: string;
  title: string;
  price_cents: number;
  stock: number;
  slug: string;
  product_images: { url: string; sort_order: number | null }[];
};

type PixResponse = {
  orderId: string;
  status: string;
  totalCents: number;
  shippingFeeCents?: number;
  pix: {
    qrCode: string;
    qrCodeBase64?: string | null;
    copyAndPaste: string;
  };
};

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

export default function CheckoutPage() {
  const { items, clearCart } = useCart();
  const [products, setProducts] = useState<Record<string, Product>>({});
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerId, setBuyerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PixResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [shipping, setShipping] = useState({
    name: "",
    phone: "",
    postalCode: "",
    state: "",
    city: "",
    neighborhood: "",
    street: "",
    number: "",
    complement: "",
  });
  const [cepLoading, setCepLoading] = useState(false);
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
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setBuyerId(data.user.id);
        if (data.user.email) {
          setBuyerEmail(data.user.email);
        }
      }
    });
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      if (items.length === 0) {
        setProducts({});
        return;
      }
      const entries = await Promise.all(
        items.map(async (item) => {
          const res = await fetch(`/api/products/${item.productId}`);
          if (!res.ok) return null;
          const data = (await res.json()) as { product?: Product };
          if (!data.product) return null;
          return data.product;
        })
      );
      const map: Record<string, Product> = {};
      for (const entry of entries) {
        if (entry) map[entry.id] = entry;
      }
      setProducts(map);
    };
    fetchProducts();
  }, [items]);

  useEffect(() => {
    setShippingQuote(null);
    setShippingError(null);
    setShippingQuotes([]);
  }, [shipping.postalCode, items]);

  const shippingFeeCents = shippingQuote?.priceCents ?? 0;
  const subtotalCents = useMemo(() => {
    return items.reduce((acc, item) => {
      const product = products[item.productId];
      if (!product) return acc;
      return acc + product.price_cents * item.quantity;
    }, 0);
  }, [items, products]);

  const totalCents = subtotalCents + shippingFeeCents;

  const stockIssues = useMemo(() => {
    return items
      .map((item) => {
        const product = products[item.productId];
        if (!product) {
          return { productId: item.productId, message: "Produto indisponivel." };
        }
        if (product.stock <= 0) {
          return { productId: item.productId, message: "Produto esgotado." };
        }
        if (product.stock < item.quantity) {
          return {
            productId: item.productId,
            message: `Estoque insuficiente (${product.stock} disponivel).`,
          };
        }
        return null;
      })
      .filter(Boolean) as { productId: string; message: string }[];
  }, [items, products]);

  const isShippingComplete =
    shipping.name.trim() &&
    shipping.phone.trim() &&
    shipping.postalCode.trim() &&
    shipping.state.trim() &&
    shipping.city.trim() &&
    shipping.neighborhood.trim() &&
    shipping.street.trim() &&
    shipping.number.trim();
  const canCheckout =
    items.length > 0 &&
    buyerEmail.trim().length > 0 &&
    stockIssues.length === 0 &&
    isShippingComplete &&
    !!shippingQuote;

  const handleLookupCep = async () => {
    const cep = normalizePostalCode(shipping.postalCode);
    if (cep.length !== 8) {
      setShippingError("Informe um CEP válido.");
      return;
    }
    setCepLoading(true);
    setShippingError(null);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = (await res.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (data.erro) {
        throw new Error("CEP não encontrado.");
      }
      setShipping((prev) => ({
        ...prev,
        street: data.logradouro ?? prev.street,
        neighborhood: data.bairro ?? prev.neighborhood,
        city: data.localidade ?? prev.city,
        state: data.uf ?? prev.state,
      }));
    } catch (err) {
      setShippingError(err instanceof Error ? err.message : "Erro ao buscar CEP.");
    } finally {
      setCepLoading(false);
    }
  };

  const handleShippingQuote = async () => {
    const cep = normalizePostalCode(shipping.postalCode);
    if (cep.length !== 8) {
      setShippingError("Informe um CEP válido para calcular o frete.");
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

  const handleCheckout = async () => {
    setError(null);
    setLoading(true);
    try {
      if (!canCheckout) {
        setError("Preencha o endereço e calcule o frete para continuar.");
        setLoading(false);
        return;
      }
      const res = await fetch("/api/checkout/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyerId: buyerId ?? undefined,
          buyerEmail,
          shipping: {
            name: shipping.name,
            phone: shipping.phone,
            postalCode: normalizePostalCode(shipping.postalCode),
            state: shipping.state,
            city: shipping.city,
            neighborhood: shipping.neighborhood,
            street: shipping.street,
            number: shipping.number,
            complement: shipping.complement || undefined,
            serviceCode: shippingQuote?.serviceCode,
          },
          items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Falha ao criar checkout Pix");
      }
      const data = (await res.json()) as PixResponse;
      setResult(data);
      clearCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado ao gerar o Pix.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.pix.copyAndPaste) return;
    try {
      await navigator.clipboard.writeText(result.pix.copyAndPaste);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const qrSrc = result?.pix.qrCodeBase64
    ? result.pix.qrCodeBase64.startsWith("data:")
      ? result.pix.qrCodeBase64
      : `data:image/png;base64,${result.pix.qrCodeBase64}`
    : null;

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-50">Checkout Pix</h1>
          <p className="text-sm text-slate-300">
            Finalize o pedido e pague via Pix.
          </p>
        </div>
        <Link
          href="/cart"
          className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 hover:border-white/30 hover:bg-white/10"
        >
          Voltar ao carrinho
        </Link>
      </div>

      {items.length === 0 && !result ? (
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-slate-300">
          Seu carrinho esta vazio.
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-slate-200">
            <div className="text-lg font-semibold text-slate-50">Seus itens</div>
            <div className="mt-4 space-y-3">
              {items.map((item) => {
                const product = products[item.productId];
                const image = product?.product_images?.[0]?.url ?? null;
                const issue = stockIssues.find((entry) => entry.productId === item.productId);
                return (
                  <div key={item.productId} className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900/60 p-3">
                    <div className="relative h-14 w-14 overflow-hidden rounded-lg bg-slate-800/70">
                      {image ? (
                        <Image src={image} alt={product?.title ?? "Produto"} fill className="object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[11px] text-slate-500">
                          Sem imagem
                        </div>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-slate-50">
                        {product?.title ?? "Produto indisponivel"}
                      </div>
                      <div className="text-xs text-slate-400">
                        {item.quantity} x {product ? formatPrice(product.price_cents) : "--"}
                      </div>
                      {issue && <div className="text-xs text-amber-200">{issue.message}</div>}
                    </div>
                    <div className="text-sm font-semibold text-slate-50">
                      {product ? formatPrice(product.price_cents * item.quantity) : "--"}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-slate-200">
            <div className="text-lg font-semibold text-slate-50">Pagamento</div>
            <div className="mt-3 space-y-3">
              <label className="text-sm text-slate-300">E-mail para o Pix</label>
              <input
                value={buyerEmail}
                onChange={(event) => setBuyerEmail(event.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
              />
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
                <div className="text-sm text-slate-300">Endereço de entrega</div>
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  <input
                    value={shipping.name}
                    onChange={(event) => setShipping((prev) => ({ ...prev, name: event.target.value }))}
                    placeholder="Nome do destinatário"
                    className="w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  <input
                    value={shipping.phone}
                    onChange={(event) => setShipping((prev) => ({ ...prev, phone: event.target.value }))}
                    placeholder="Telefone/WhatsApp"
                    className="w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    value={shipping.postalCode}
                    onChange={(event) => setShipping((prev) => ({ ...prev, postalCode: event.target.value }))}
                    placeholder="CEP"
                    className="flex-1 rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleLookupCep}
                    disabled={cepLoading}
                    className={clsx(
                      "rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-100 hover:border-white/30 hover:bg-white/10",
                      cepLoading && "opacity-60"
                    )}
                  >
                    {cepLoading ? "Buscando..." : "Buscar CEP"}
                  </button>
                </div>
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  <input
                    value={shipping.street}
                    onChange={(event) => setShipping((prev) => ({ ...prev, street: event.target.value }))}
                    placeholder="Rua"
                    className="w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  <input
                    value={shipping.number}
                    onChange={(event) => setShipping((prev) => ({ ...prev, number: event.target.value }))}
                    placeholder="Número"
                    className="w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  <input
                    value={shipping.complement}
                    onChange={(event) => setShipping((prev) => ({ ...prev, complement: event.target.value }))}
                    placeholder="Complemento (opcional)"
                    className="w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  <input
                    value={shipping.neighborhood}
                    onChange={(event) => setShipping((prev) => ({ ...prev, neighborhood: event.target.value }))}
                    placeholder="Bairro"
                    className="w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  <input
                    value={shipping.city}
                    onChange={(event) => setShipping((prev) => ({ ...prev, city: event.target.value }))}
                    placeholder="Cidade"
                    className="w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  <input
                    value={shipping.state}
                    onChange={(event) => setShipping((prev) => ({ ...prev, state: event.target.value }))}
                    placeholder="UF"
                    className="w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShippingQuote}
                    disabled={shippingLoading}
                    className={clsx(
                      "rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 px-4 py-2 text-xs font-semibold text-slate-900",
                      shippingLoading && "opacity-60"
                    )}
                  >
                    {shippingLoading ? "Calculando..." : "Calcular frete"}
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
                            "flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs text-slate-200 transition",
                            isSelected
                              ? "border-emerald-500/40 bg-emerald-500/10"
                              : "border-white/10 bg-slate-900/60 hover:border-white/20"
                          )}
                        >
                          <span className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="shippingQuote"
                              checked={isSelected}
                              onChange={() => setShippingQuote(quote)}
                            />
                            {logo ? (
                              <div className="relative h-8 w-8 overflow-hidden rounded-full border border-white/10 bg-white/10">
                                <Image src={logo} alt={quote.service} fill className="object-cover" />
                              </div>
                            ) : (
                              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-semibold text-emerald-200">
                                {quote.service.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                            <span>
                              <span className="text-sm font-semibold text-slate-50">{quote.service}</span>
                              <span className="block text-[11px] text-slate-400">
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
                {shippingError && <p className="mt-2 text-xs text-amber-200">{shippingError}</p>}
              </div>
              <div className="flex items-center justify-between text-sm text-slate-300">
                <span>Subtotal</span>
                <span>{formatPrice(subtotalCents)}</span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-300">
                <span>Frete</span>
                <span>{shippingQuote ? formatPrice(shippingFeeCents) : "Calcule o frete"}</span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-300">
                <span>Total</span>
                <span className="text-base font-semibold text-slate-50">{formatPrice(totalCents)}</span>
              </div>
              <button
                onClick={handleCheckout}
                disabled={loading || !canCheckout}
                className={clsx(
                  "inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 px-4 py-3 text-sm font-semibold text-slate-900",
                  (loading || !canCheckout) && "opacity-60 cursor-not-allowed"
                )}
              >
                <CreditCard size={16} />
                {loading ? "Gerando Pix..." : "Gerar Pix"}
              </button>
              {error && <p className="text-sm text-amber-300">Nao foi possivel gerar o Pix: {error}</p>}
              {stockIssues.length > 0 && (
                <p className="text-xs text-amber-200">
                  Ajuste a quantidade dos itens com estoque insuficiente.
                </p>
              )}
              {!buyerId && (
                <p className="text-xs text-slate-400">
                  Para acompanhar o pedido depois, faca login antes de finalizar.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {result && (
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-6 text-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-lg font-semibold text-slate-50">Pix gerado</div>
              <div className="text-sm text-slate-300">Pedido {result.orderId}</div>
            </div>
            <Link
              href={`/orders/${result.orderId}`}
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 hover:border-white/30 hover:bg-white/10"
            >
              Ver status do pedido
            </Link>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-[220px_1fr]">
            <div className="flex items-center justify-center rounded-xl border border-white/10 bg-slate-900/60 p-4">
              {qrSrc ? (
                <Image src={qrSrc} alt="QR Code Pix" width={180} height={180} />
              ) : (
                <div className="flex flex-col items-center gap-2 text-xs text-slate-400">
                  <QrCode size={32} />
                  QR indisponivel
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div className="text-sm text-slate-300">Copia e cola</div>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-xs text-slate-200">
                <span className="flex-1 break-all">{result.pix.copyAndPaste}</span>
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 px-3 py-1 text-xs text-slate-200 hover:border-white/30"
                >
                  <Copy size={12} />
                  {copied ? "Copiado" : "Copiar"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
