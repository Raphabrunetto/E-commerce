import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { productUpdateSchema } from "@/lib/validation/product";
import { slugify } from "@/lib/slug";

export const runtime = "nodejs";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteParams) {
  const supabase = createSupabaseServerClient();
  const { id } = await params;
  const { data, error } = await supabase
    .from("products")
    .select(
      "id,title,description,price_cents,original_price_cents,condition,category,stock,weight_grams,length_cm,width_cm,height_cm,is_active,slug,product_images(id,url,sort_order)"
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Falha ao carregar produto" }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Produto não encontrado" }, { status: 404 });
  }

  return NextResponse.json({ product: data });
}

export async function PUT(request: Request, { params }: RouteParams) {
  const supabase = createSupabaseServerClient();
  const { id } = await params;
  const { data: userResult } = await supabase.auth.getUser();
  if (!userResult?.user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const json = await request.json();
  const parsed = productUpdateSchema.safeParse({ ...json, id });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const payload = parsed.data;
  const updates: Record<string, unknown> = {};

  if (payload.title) {
    updates.title = payload.title;
    updates.slug = slugify(payload.title);
  }
  if (payload.description !== undefined) updates.description = payload.description;
  if (payload.priceCents !== undefined) updates.price_cents = payload.priceCents;
  if (payload.originalPriceCents !== undefined) updates.original_price_cents = payload.originalPriceCents;
  if (payload.condition !== undefined) updates.condition = payload.condition;
  if (payload.category !== undefined) updates.category = payload.category;
  if (payload.stock !== undefined) updates.stock = payload.stock;
  if (payload.weightGrams !== undefined) updates.weight_grams = payload.weightGrams;
  if (payload.lengthCm !== undefined) updates.length_cm = payload.lengthCm;
  if (payload.widthCm !== undefined) updates.width_cm = payload.widthCm;
  if (payload.heightCm !== undefined) updates.height_cm = payload.heightCm;
  if (payload.isActive !== undefined) updates.is_active = payload.isActive;

  const { error } = await supabase.from("products").update(updates).eq("id", id);
  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Não foi possível atualizar" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const supabase = createSupabaseServerClient();
  const { id } = await params;
  const { data: userResult } = await supabase.auth.getUser();
  if (!userResult?.user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Não foi possível remover" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
