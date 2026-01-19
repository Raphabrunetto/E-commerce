import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const supabase = createSupabaseServerClient();
  const { data: userResult } = await supabase.auth.getUser();
  if (!userResult?.user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const body = (await request.json()) as { productId?: string; order?: string[] };
  if (!body.productId || !body.order || !Array.isArray(body.order) || body.order.length === 0) {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  for (let i = 0; i < body.order.length; i++) {
    const imageId = body.order[i];
    const { error } = await supabase
      .from("product_images")
      .update({ sort_order: i })
      .eq("id", imageId)
      .eq("product_id", body.productId);
    if (error) {
      console.error(error);
      return NextResponse.json({ error: "Falha ao atualizar ordenação" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
