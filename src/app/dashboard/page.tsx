"use client";

import Image from "next/image";
import type { DragEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronLeft, ChevronRight, LogOut, RefreshCw, Upload, Plus } from "lucide-react";
import clsx from "clsx";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const formSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  category: z.string().min(2),
  price: z.coerce.number().positive(),
  originalPrice: z.preprocess(
    (val) => (val === "" || val === null || val === undefined ? undefined : Number(val)),
    z.coerce.number().positive().optional()
  ),
  condition: z.enum(["new", "used"]).default("new"),
  stock: z.coerce.number().int().nonnegative(),
  weightGrams: z.coerce.number().int().positive(),
  lengthCm: z.coerce.number().int().positive(),
  widthCm: z.coerce.number().int().positive(),
  heightCm: z.coerce.number().int().positive(),
  isActive: z.boolean().default(true),
}).superRefine((val, ctx) => {
  if (val.originalPrice !== undefined && val.originalPrice < val.price) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Preço original deve ser maior ou igual ao preço atual",
      path: ["originalPrice"],
    });
  }
});

type FormValues = z.infer<typeof formSchema>;

type Product = {
  id: string;
  title: string;
  description: string | null;
  price_cents: number;
  original_price_cents: number | null;
  condition: "new" | "used";
  category: string | null;
  stock: number;
  weight_grams: number | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  is_active: boolean;
  slug: string;
};

type ProductImage = {
  id: string;
  url: string;
  sort_order: number | null;
};

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function getDiscountPercent(price: number, original: number | null): number | null {
  if (!original || original <= price) return null;
  return Math.round(((original - price) / original) * 100);
}

export default function DashboardPage() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "",
      price: 0,
      originalPrice: undefined,
      condition: "new",
      stock: 0,
      weightGrams: 500,
      lengthCm: 20,
      widthCm: 15,
      heightCm: 10,
      isActive: true,
    },
  });

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadProductId, setUploadProductId] = useState("");
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [productImages, setProductImages] = useState<ProductImage[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const imagesScrollRef = useRef<HTMLDivElement | null>(null);
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

  const fetchProducts = useMemo(
    () => async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/products?all=true&limit=50");
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? "Falha ao listar produtos");
        }
        const data = (await res.json()) as { products: Product[] };
        const list = data.products ?? [];
        setProducts(list);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro inesperado ao listar produtos");
      } finally {
        setLoading(false);
      }
    },
    [uploadProductId]
  );

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    const fetchImages = async () => {
      if (!uploadProductId) {
        setProductImages([]);
        return;
      }
      const res = await fetch(`/api/products/${uploadProductId}`);
      if (!res.ok) {
        setProductImages([]);
        return;
      }
      const data = (await res.json()) as { product?: { product_images?: ProductImage[] } };
      const imgs = data.product?.product_images ?? [];
      setProductImages(imgs.slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)));
    };
    fetchImages();
  }, [uploadProductId]);

  const onSubmit = async (values: FormValues) => {
    setMessage(null);
    setError(null);
    try {
      const payload = {
        title: values.title,
        description: values.description,
        category: values.category,
        priceCents: Math.round(values.price * 100),
        originalPriceCents:
          values.originalPrice !== undefined ? Math.round(values.originalPrice * 100) : undefined,
        condition: values.condition,
        stock: values.stock,
        weightGrams: values.weightGrams,
        lengthCm: values.lengthCm,
        widthCm: values.widthCm,
        heightCm: values.heightCm,
        isActive: values.isActive,
      };

      const res = await fetch(editingId ? `/api/products/${editingId}` : "/api/products", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Erro ao criar produto (verifique autenticacao/role)");
      }
      const body = (await res.json().catch(() => ({}))) as { product?: { id: string; slug: string } };
      setMessage(editingId ? "Produto atualizado com sucesso." : `Produto criado com sucesso. ID: ${body?.product?.id ?? ""}`);
      setEditingId(null);
      reset({
        title: "",
        description: "",
        category: "",
        price: 0,
        originalPrice: undefined,
        condition: "new",
        stock: 0,
        weightGrams: 500,
        lengthCm: 20,
        widthCm: 15,
        heightCm: 10,
        isActive: true,
      });
      fetchProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado");
    }
  };

  const handleUpload = async () => {
    if (!uploadProductId || uploadFiles.length === 0) {
      setUploadStatus("error");
      setUploadMessage("Selecione um produto e pelo menos um arquivo.");
      return;
    }
    setUploadStatus("uploading");
    setUploadMessage(null);
    try {
      const successes: string[] = [];
      for (const file of uploadFiles) {
        const res = await fetch("/api/uploads/product-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: uploadProductId,
            fileName: file.name,
            contentType: file.type || "application/octet-stream",
          }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? "Erro ao gerar URL de upload");
        }
        const data = (await res.json()) as { uploadUrl: string; publicUrl: string };

        const uploadRes = await fetch(data.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        if (!uploadRes.ok) {
          throw new Error("Falha ao enviar um dos arquivos para o Storage");
        }
        successes.push(data.publicUrl);
      }

      setUploadStatus("done");
      setUploadMessage(`Upload concluido (${successes.length} arquivo[s]). Ultima URL: ${successes.at(-1)}`);
      setUploadFiles([]);
    } catch (err) {
      setUploadStatus("error");
      setUploadMessage(err instanceof Error ? err.message : "Erro inesperado no upload");
    }
  };

  const persistOrder = async (images: ProductImage[]) => {
    const res = await fetch("/api/product-images/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: uploadProductId, order: images.map((i) => i.id) }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? "Erro ao salvar ordenacao");
    }
  };

  const handleDeleteImage = async (id: string) => {
    setUploadStatus("uploading");
    setUploadMessage("Removendo imagem...");
    const res = await fetch(`/api/product-images/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setUploadStatus("error");
      setUploadMessage(body.error ?? "Erro ao remover imagem");
      return;
    }
    const remaining = productImages.filter((img) => img.id !== id);
    setProductImages(remaining);
    try {
      if (remaining.length > 0) {
        await persistOrder(remaining);
      }
      setUploadStatus("done");
      setUploadMessage("Imagem removida");
    } catch (err) {
      setUploadStatus("error");
      setUploadMessage(err instanceof Error ? err.message : "Erro ao salvar ordenacao apos remocao");
    }
  };

  const handleLogout = async () => {
    const res = await supabase.auth.signOut();
    if (!res.error) {
      window.location.href = "/";
    }
  };

  const handleDragStart = (index: number) => (event: DragEvent<HTMLDivElement>) => {
    setDragIndex(index);
    setDragOverIndex(index);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
  };

  const handleDragOver = (index: number) => (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
    event.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (index: number) => async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const fromValue = dragIndex ?? Number(event.dataTransfer.getData("text/plain"));
    const fromIndex = Number.isNaN(fromValue) ? null : fromValue;
    setDragIndex(null);
    setDragOverIndex(null);
    if (fromIndex === null || fromIndex === index) return;

    const newOrder = [...productImages];
    const [item] = newOrder.splice(fromIndex, 1);
    newOrder.splice(index, 0, item);
    setProductImages(newOrder);
    setUploadStatus("uploading");
    setUploadMessage("Salvando ordenacao...");
    try {
      await persistOrder(newOrder);
      setUploadStatus("done");
      setUploadMessage("Ordenacao salva");
    } catch (err) {
      setUploadStatus("error");
      setUploadMessage(err instanceof Error ? err.message : "Erro ao reordenar imagens");
    }
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const scrollImages = (direction: "prev" | "next") => {
    const container = imagesScrollRef.current;
    if (!container) return;
    const amount = Math.max(container.clientWidth * 0.8, 220);
    container.scrollBy({ left: direction === "next" ? amount : -amount, behavior: "smooth" });
  };

  return (
    <div className="relative mx-auto max-w-6xl px-6 py-10 overflow-hidden">
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          aria-hidden="true"
          className="graffiti-bomber graffiti-outline w-full -translate-y-6 text-center text-[clamp(260px,38vw,640px)] leading-none tracking-[0.02em] opacity-25 rotate-[-6deg] scale-x-[1.15]"
        >
          JN7
        </div>
      </div>
      <div className="relative z-10 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-50">Gestão de produtos</h1>
          <p className="text-sm text-slate-300">
            Criação e listagem de produtos. Requer usuário autenticado com role seller/admin para gravar via API (RLS no
            Supabase).
          </p>
          <button
            onClick={handleLogout}
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-100 hover:border-white/30 hover:bg-white/10"
          >
            <LogOut size={14} />
            Sair
          </button>
        </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-50">Novo produto</h2>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-3 text-sm">
            <div>
              <label className="text-slate-300">Titulo</label>
              <input
                {...register("title")}
                className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
              />
              {errors.title && <p className="text-xs text-amber-300">{errors.title.message}</p>}
            </div>
            <div>
              <label className="text-slate-300">Descricao</label>
              <textarea
                {...register("description")}
                rows={3}
                className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
              />
              {errors.description && <p className="text-xs text-amber-300">{errors.description.message}</p>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-300">Categoria</label>
                <input
                  {...register("category")}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                />
                {errors.category && <p className="text-xs text-amber-300">{errors.category.message}</p>}
              </div>
              <div>
                <label className="text-slate-300">Preço (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  {...register("price")}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                />
                {errors.price && <p className="text-xs text-amber-300">{errors.price.message}</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-300">Preço original (R$) - opcional</label>
                <input
                  type="number"
                  step="0.01"
                  {...register("originalPrice")}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  placeholder="Ex: 499.90"
                />
                {errors.originalPrice && <p className="text-xs text-amber-300">{errors.originalPrice.message}</p>}
              </div>
              <div>
                <label className="text-slate-300">Condição</label>
                <select
                  {...register("condition")}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                >
                  <option value="new">Novo</option>
                  <option value="used">Usado</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-300">Estoque</label>
                <input
                  type="number"
                  {...register("stock")}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                />
                {errors.stock && <p className="text-xs text-amber-300">{errors.stock.message}</p>}
              </div>
              <div className="flex items-center gap-2 pt-6">
                <input type="checkbox" id="isActive" {...register("isActive")} className="h-4 w-4" />
                <label htmlFor="isActive" className="text-slate-300">
                  Ativo
                </label>
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/40 p-3">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Frete</div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300">Peso (gramas)</label>
                  <input
                    type="number"
                    {...register("weightGrams")}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  {errors.weightGrams && <p className="text-xs text-amber-300">{errors.weightGrams.message}</p>}
                </div>
                <div>
                  <label className="text-slate-300">Comprimento (cm)</label>
                  <input
                    type="number"
                    {...register("lengthCm")}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  {errors.lengthCm && <p className="text-xs text-amber-300">{errors.lengthCm.message}</p>}
                </div>
                <div>
                  <label className="text-slate-300">Largura (cm)</label>
                  <input
                    type="number"
                    {...register("widthCm")}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  {errors.widthCm && <p className="text-xs text-amber-300">{errors.widthCm.message}</p>}
                </div>
                <div>
                  <label className="text-slate-300">Altura (cm)</label>
                  <input
                    type="number"
                    {...register("heightCm")}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                  />
                  {errors.heightCm && <p className="text-xs text-amber-300">{errors.heightCm.message}</p>}
                </div>
              </div>
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className={clsx(
                "flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-indigo-500/20 transition",
                isSubmitting && "opacity-70"
              )}
            >
              <Upload size={16} />
              {isSubmitting ? "Enviando..." : editingId ? "Salvar alterações" : "Criar produto"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  reset({
                    title: "",
                    description: "",
                    category: "",
                    price: 0,
                    originalPrice: undefined,
                    condition: "new",
                    stock: 0,
                    isActive: true,
                  });
                }}
                className="text-xs text-slate-300 underline"
              >
                Cancelar edição
              </button>
            )}
            {message && <p className="text-sm text-emerald-300">{message}</p>}
            {error && <p className="text-sm text-amber-300">{error}</p>}
          </form>
          <div className="mt-6 border-t border-white/10 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-50">Imagens do produto</h3>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
              <div className="space-y-2">
                <label className="text-sm text-slate-300">Produto</label>
                <select
                  value={uploadProductId}
                  onChange={(e) => setUploadProductId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-slate-100 focus:outline-none"
                >
                  <option value="">Selecione um produto</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.slug})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm text-slate-300">Adicionar</label>
                <div className="flex items-center gap-3">
                  <label
                    htmlFor="product-images-upload"
                    title="Selecionar imagens"
                    className={clsx(
                      "inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-slate-900/60 text-slate-100 transition hover:border-white/30",
                      uploadStatus === "uploading" && "opacity-60"
                    )}
                  >
                    <Plus size={18} />
                  </label>
                  {uploadFiles.length > 0 && (
                    <span className="text-xs text-slate-400">
                      {uploadFiles.length} arquivo(s) selecionado(s)
                    </span>
                  )}
                </div>
                <input
                  id="product-images-upload"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => setUploadFiles(e.target.files ? Array.from(e.target.files) : [])}
                  className="sr-only"
                />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <button
                onClick={handleUpload}
                disabled={uploadStatus === "uploading" || !uploadProductId || uploadFiles.length === 0}
                title={!uploadProductId || uploadFiles.length === 0 ? "Selecione um produto e imagens" : undefined}
                className={clsx(
                  "inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-indigo-500/20 transition",
                  (uploadStatus === "uploading" || !uploadProductId || uploadFiles.length === 0) &&
                    "opacity-60 cursor-not-allowed"
                )}
              >
                <Upload size={16} />
                {uploadStatus === "uploading" ? "Enviando..." : "Enviar imagens"}
              </button>
              {uploadMessage && (
                <p className={clsx("text-sm", uploadStatus === "done" ? "text-emerald-300" : "text-amber-300")}>
                  {uploadMessage}
                </p>
              )}
            </div>
          {uploadFiles.length > 0 && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {uploadFiles.map((file) => (
                <div
                  key={file.name + file.size}
                  className="overflow-hidden rounded-xl border border-dashed border-white/10 bg-slate-900/60 p-2 text-xs text-slate-200"
                >
                  <p className="line-clamp-2">{file.name}</p>
                </div>
              ))}
            </div>
          )}

            <div className="mt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-300">Imagens cadastradas</p>
                {productImages.length > 0 && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => scrollImages("prev")}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-100 hover:border-white/30 hover:bg-white/10"
                      aria-label="Imagem anterior"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      onClick={() => scrollImages("next")}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-100 hover:border-white/30 hover:bg-white/10"
                      aria-label="Proxima imagem"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>

              {productImages.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">Nenhuma imagem cadastrada para este produto.</p>
              ) : (
                <div
                  ref={imagesScrollRef}
                  className="scrollbar-hidden mt-2 flex gap-3 overflow-x-auto pb-2 pr-2 snap-x snap-mandatory"
                >
                  {productImages.map((img, idx) => (
                    <div
                      key={img.id}
                      draggable
                      title="Arraste para ordenar"
                      onDragStart={handleDragStart(idx)}
                      onDragOver={handleDragOver(idx)}
                      onDrop={handleDrop(idx)}
                      onDragEnd={handleDragEnd}
                      className={clsx(
                        "relative h-40 w-52 flex-shrink-0 snap-start overflow-hidden rounded-xl border border-white/10 bg-slate-900/60 p-2 cursor-grab active:cursor-grabbing",
                        dragIndex !== null && dragOverIndex === idx && "ring-2 ring-indigo-400/40"
                      )}
                    >
                      <div className="relative h-28 overflow-hidden rounded-lg">
                        <Image src={img.url} alt="Imagem do produto" fill sizes="200px" className="object-cover" />
                      </div>
                      <div className="mt-2 flex items-center justify-end text-[11px] text-slate-300">
                        <button
                          onClick={() => handleDeleteImage(img.id)}
                          disabled={uploadStatus === "uploading"}
                          className="rounded-full border border-white/10 px-2 py-1 text-amber-200 hover:border-white/30 disabled:opacity-40"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-50">Produtos (ultimos)</h2>
            <button
              onClick={fetchProducts}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-100 hover:border-white/30 hover:bg-white/10"
            >
              <RefreshCw size={14} />
              Atualizar
            </button>
          </div>
          {loading && <p className="mt-3 text-sm text-slate-400">Carregando...</p>}
          {error && !loading && <p className="mt-3 text-sm text-amber-300">{error}</p>}
          {!loading && products.length === 0 && (
            <p className="mt-3 text-sm text-slate-400">Nenhum produto listado.</p>
          )}
          <div className="mt-3 space-y-3">
            {products.map((product) => {
              const discount = getDiscountPercent(product.price_cents, product.original_price_cents);
              return (
                <div
                  key={product.id}
                  className="rounded-xl border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-200"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-50">{product.title}</span>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-200">
                        {product.condition === "used" ? "Usado" : "Novo"}
                      </span>
                    </div>
                    <span
                      className={clsx(
                        "rounded-full px-2 py-1 text-xs font-semibold",
                        product.is_active
                          ? "bg-emerald-500/15 text-emerald-200 border border-emerald-500/30"
                          : "bg-amber-500/15 text-amber-200 border border-amber-500/30"
                      )}
                    >
                      {product.is_active ? "Ativo" : "Inativo"}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span>{formatPrice(product.price_cents)}</span>
                      {product.original_price_cents && product.original_price_cents > product.price_cents ? (
                        <>
                          <span className="text-xs text-slate-500 line-through">
                            {formatPrice(product.original_price_cents)}
                          </span>
                          {discount ? (
                            <span className="rounded-full bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-200 border border-emerald-500/30">
                              -{discount}%
                            </span>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                    <span className="text-slate-300">
                      {product.stock > 0 ? `${product.stock} em estoque` : "Esgotado"}
                    </span>
                  </div>
                  <div className="mt-2 flex justify-end">
                    <button
                      onClick={() => {
                        setEditingId(product.id);
                        reset({
                          title: product.title,
                          description: product.description ?? "",
                          category: product.category ?? "",
                          price: product.price_cents / 100,
                          originalPrice: product.original_price_cents
                            ? product.original_price_cents / 100
                            : undefined,
                          condition: product.condition,
                          stock: product.stock,
                          weightGrams: product.weight_grams ?? 500,
                          lengthCm: product.length_cm ?? 20,
                          widthCm: product.width_cm ?? 15,
                          heightCm: product.height_cm ?? 10,
                          isActive: product.is_active,
                        });
                      }}
                      className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-100 hover:border-white/30 hover:bg-white/10"
                    >
                      Editar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        </div>
      </div>
      </div>
    </div>
  );
}
