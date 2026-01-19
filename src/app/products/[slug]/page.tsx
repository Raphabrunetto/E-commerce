"use client";

import Image from "next/image";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, ShoppingCart, Star, X } from "lucide-react";
import clsx from "clsx";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useCart } from "@/lib/cart";

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function getDiscountPercent(price: number, original: number | null | undefined) {
  if (!original || original <= 0 || original <= price) return null;
  return Math.round(((original - price) / original) * 100);
}

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;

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
  product_images: { url: string; sort_order: number | null }[];
};

type Recommended = {
  id: string;
  title: string;
  price_cents: number;
  slug: string;
  product_images: { url: string | null; sort_order: number | null }[];
};

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [recommended, setRecommended] = useState<Recommended[]>([]);
  const [added, setAdded] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const { addItem, totalItems } = useCart();

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      setError(null);
      const { data, error } = await supabase
        .from("products")
        .select(
          "id, title, description, price_cents, original_price_cents, condition, category, stock, is_active, slug, product_images(url, sort_order)"
        )
        .eq("slug", slug)
        .maybeSingle();

      if (error) {
        console.error("Erro ao buscar produto:", error);
        setError("Erro ao carregar produto");
        setLoading(false);
        return;
      }
      if (!data || !data.is_active) {
        notFound();
        return;
      }
      const normalizedImages = (data.product_images ?? [])
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      setProduct({ ...data, product_images: normalizedImages });
      setActiveImageIndex(0);
      setQuantity(1);
      setLoading(false);

      if (data.category) {
        const { data: recs } = await supabase
          .from("products")
          .select("id,title,price_cents,slug,product_images(url,sort_order)")
          .eq("category", data.category)
          .eq("is_active", true)
          .neq("id", data.id)
          .order("created_at", { ascending: false })
          .limit(4);

        if (recs) {
          const normalized = recs.map((p) => ({
            ...p,
            product_images: (p.product_images ?? [])
              .slice()
              .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
          })) as Recommended[];
          setRecommended(normalized);
        }
      } else {
        setRecommended([]);
      }
    };
    fetchProduct();
  }, [slug, supabase]);

  const images = product?.product_images ?? [];
  const hasMultipleImages = images.length > 1;
  const activeImage = images[activeImageIndex]?.url ?? null;

  useEffect(() => {
    if (!hasMultipleImages || lightbox) return;
    const timer = window.setInterval(() => {
      setActiveImageIndex((prev) => (prev + 1) % images.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [hasMultipleImages, images.length, lightbox]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-10 text-slate-200">
        <p>Carregando produto...</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-10 text-slate-200">
        <p className="text-amber-300">{error ?? "Produto nao encontrado"}</p>
      </div>
    );
  }

  const whatsappLink =
    whatsappNumber && product
      ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
          `Ola! Vim pelo site e quero o produto: ${product.title} (${product.slug})`
        )}`
      : null;

  const discount = getDiscountPercent(product.price_cents, product.original_price_cents);
  const canBuy = product.stock > 0;
  const maxQuantity = product.stock > 0 ? product.stock : 1;
  const handleNextImage = () => {
    if (!hasMultipleImages) return;
    setActiveImageIndex((prev) => (prev + 1) % images.length);
  };
  const handlePrevImage = () => {
    if (!hasMultipleImages) return;
    setActiveImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  return (
    <div className="min-h-screen bg-[#06050b] text-slate-100">
      <div className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
          <Link
            href="/#catalogo"
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white"
          >
            <ArrowLeft size={16} />
            Voltar
          </Link>
          <Link
            href="/#catalogo"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-300 hover:border-white/30 hover:text-white"
            aria-label="Fechar"
          >
            <X size={16} />
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="mx-auto w-full max-w-[680px]">
            <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#0b0c14]">
              {activeImage ? (
                <button
                  type="button"
                  onClick={() => setLightbox(activeImage)}
                  className="relative block aspect-[5/4] w-full bg-slate-950/40"
                >
                  <Image
                    src={activeImage}
                    alt={product.title}
                    fill
                    className="object-contain"
                    sizes="(max-width: 768px) 100vw, 700px"
                  />
                </button>
              ) : (
                <div className="flex aspect-[5/4] items-center justify-center text-sm text-slate-500">
                  Sem imagens para este produto.
                </div>
              )}
              {hasMultipleImages && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevImage}
                    className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/60 p-2 text-white transition hover:bg-black/80"
                    aria-label="Imagem anterior"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextImage}
                    className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/60 p-2 text-white transition hover:bg-black/80"
                    aria-label="Proxima imagem"
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}
            </div>
            {hasMultipleImages && (
              <div className="mt-4 grid grid-cols-5 gap-3">
                {images.map((img, index) => (
                  <button
                    key={`${img.url}-${index}`}
                    type="button"
                    onClick={() => setActiveImageIndex(index)}
                    className={clsx(
                      "relative aspect-square overflow-hidden rounded-2xl border",
                      index === activeImageIndex
                        ? "border-fuchsia-400/70 ring-2 ring-fuchsia-400/50"
                        : "border-white/10 hover:border-white/30"
                    )}
                  >
                    <Image src={img.url} alt={product.title} fill className="object-cover" sizes="120px" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-fuchsia-500/40 bg-fuchsia-500/15 px-3 py-1 text-xs font-semibold text-fuchsia-200">
                {product.category ?? "Geral"}
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
                {product.condition === "used" ? "Usado" : "Novo"}
              </span>
            </div>

            <div>
              <h1 className="text-3xl font-semibold text-white sm:text-4xl">{product.title}</h1>
              <div className="mt-3 flex items-center gap-3 text-sm text-slate-400">
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} size={16} className="text-slate-600" />
                  ))}
                </div>
                <span>Sem avaliacoes</span>
              </div>
            </div>

            <div className="flex items-end gap-4">
              <div className="text-4xl font-semibold text-fuchsia-200">
                {formatPrice(product.price_cents)}
              </div>
              {product.original_price_cents && product.original_price_cents > product.price_cents ? (
                <div className="pb-1 text-sm text-slate-400">
                  <span className="mr-2 line-through">
                    {formatPrice(product.original_price_cents)}
                  </span>
                  {discount ? (
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-1 text-xs text-emerald-200">
                      -{discount}%
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div>
              <div className="text-sm font-semibold text-slate-200">Descricao</div>
              <p className="mt-2 text-sm text-slate-400">
                {product.description ?? "Sem descricao informada."}
              </p>
            </div>

            <div>
              <div className="text-sm font-semibold text-slate-200">Especificacoes</div>
              <div className="mt-3 space-y-2 text-sm text-slate-300">
                <div className="flex items-center gap-2">
                  <Check size={16} className="text-fuchsia-300" />
                  {product.stock > 0 ? `${product.stock} unidades em estoque` : "Produto esgotado"}
                </div>
                <div className="flex items-center gap-2">
                  <Check size={16} className="text-fuchsia-300" />
                  Categoria: {product.category ?? "Geral"}
                </div>
                <div className="flex items-center gap-2">
                  <Check size={16} className="text-fuchsia-300" />
                  Condicao: {product.condition === "used" ? "Usado" : "Novo"}
                </div>
                <div className="flex items-center gap-2">
                  <Check size={16} className="text-fuchsia-300" />
                  Entrega via frete calculado no checkout
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 text-slate-200 hover:border-white/30"
                >
                  -
                </button>
                <span className="w-8 text-center text-lg font-semibold text-white">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((prev) => Math.min(maxQuantity, prev + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 text-slate-200 hover:border-white/30"
                >
                  +
                </button>
              </div>
              <span className="text-xs text-slate-400">Quantidade</span>
            </div>

            <button
              type="button"
              onClick={() => {
                addItem(product.id, quantity);
                setAdded(true);
                setTimeout(() => setAdded(false), 1500);
              }}
              disabled={!canBuy}
              className={clsx(
                "flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-4 py-4 text-sm font-semibold text-slate-900 shadow-lg shadow-fuchsia-500/30",
                !canBuy && "cursor-not-allowed opacity-60"
              )}
            >
              <ShoppingCart size={18} />
              {canBuy ? (added ? "Adicionado ao carrinho" : "Adicionar ao carrinho") : "Esgotado"}
            </button>

            {whatsappLink ? (
              <a
                href={whatsappLink}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-4 text-sm font-semibold text-white shadow-lg shadow-emerald-500/30"
              >
                Falar no WhatsApp
              </a>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-center text-sm text-slate-300">
                WhatsApp nao configurado
              </div>
            )}
          </div>
        </div>

        {recommended.length > 0 && (
          <div className="mt-12">
            <div className="text-sm uppercase tracking-[0.2em] text-slate-400">Recomendados</div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {recommended.map((item) => {
                const thumb = item.product_images[0]?.url ?? null;
                return (
                  <Link
                    key={item.id}
                    href={`/products/${item.slug}`}
                    className="group overflow-hidden rounded-3xl border border-white/10 bg-[#0b0c14] text-slate-200 shadow-lg shadow-black/20 transition hover:border-white/30"
                  >
                    <div className="relative aspect-[4/3] w-full bg-slate-900/70">
                      {thumb ? (
                        <Image
                          src={thumb}
                          alt={item.title}
                          fill
                          className="object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm text-slate-500">
                          Sem imagem
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="text-sm font-semibold text-slate-50 line-clamp-1">{item.title}</div>
                      <div className="text-sm text-slate-300">{formatPrice(item.price_cents)}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="relative w-full max-w-4xl">
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="absolute right-2 top-2 rounded-full bg-black/70 px-3 py-1 text-sm font-semibold text-white hover:bg-black"
            >
              Fechar
            </button>
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-900">
              <Image src={lightbox} alt={product.title} fill className="object-contain" sizes="100vw" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
