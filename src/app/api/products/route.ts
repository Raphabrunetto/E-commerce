import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { productInputSchema } from "@/lib/validation/product";
import { slugify } from "@/lib/slug";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const supabase = createSupabaseServerClient();
  const { searchParams } = new URL(request.url);

  const q = searchParams.get("q") ?? "";
  const all = searchParams.get("all") === "true";
  const category = searchParams.get("category");
  const minPrice = searchParams.get("minPrice");
  const maxPrice = searchParams.get("maxPrice");
  const limit = Number(searchParams.get("limit") ?? "30");

  let query = supabase
    .from("products")
    .select(
      "id,title,description,price_cents,original_price_cents,condition,category,stock,weight_grams,length_cm,width_cm,height_cm,is_active,slug,product_images(url,sort_order)"
    )
    .order("created_at", { ascending: false })
    .order("sort_order", { foreignTable: "product_images", ascending: true, nullsFirst: true })
    .limit(isNaN(limit) ? 30 : Math.min(50, Math.max(1, limit)));

  if (!all) {
    query = query.eq("is_active", true);
  }
  if (q) {
    query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
  }
  if (category) {
    query = query.eq("category", category);
  }
  if (minPrice && !isNaN(Number(minPrice))) {
    query = query.gte("price_cents", Number(minPrice));
  }
  if (maxPrice && !isNaN(Number(maxPrice))) {
    query = query.lte("price_cents", Number(maxPrice));
  }

  const { data, error } = await query;
  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Falha ao listar produtos" }, { status: 500 });
  }

  return NextResponse.json({ products: data });
}

export async function POST(request: Request) {
  const supabase = createSupabaseServerClient();
  const { data: userResult } = await supabase.auth.getUser();
  const user = userResult?.user;

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const json = await request.json();
  const parsed = productInputSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const payload = parsed.data;
  const baseSlug = slugify(payload.title);
  let finalSlug = baseSlug;

  // Garantir slug único simples.
  for (let i = 0; i < 3; i++) {
    const { data: existing } = await supabase
      .from("products")
      .select("id")
      .eq("slug", finalSlug)
      .single();
    if (!existing) break;
    finalSlug = `${baseSlug}-${Math.floor(Math.random() * 9999)}`;
  }

  const { data: product, error } = await supabase
    .from("products")
    .insert({
      title: payload.title,
      description: payload.description,
      price_cents: payload.priceCents,
      original_price_cents: payload.originalPriceCents ?? null,
      condition: payload.condition ?? "new",
      category: payload.category,
      stock: payload.stock,
      weight_grams: payload.weightGrams,
      length_cm: payload.lengthCm,
      width_cm: payload.widthCm,
      height_cm: payload.heightCm,
      is_active: payload.isActive ?? true,
      slug: finalSlug,
      created_by: user.id,
    })
    .select("id, slug")
    .single();

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Não foi possível criar produto" }, { status: 500 });
  }

  return NextResponse.json({ product });
}
