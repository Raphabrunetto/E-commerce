import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = createSupabaseServerClient();
  const { data: userResult } = await supabase.auth.getUser();
  if (!userResult?.user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const { error } = await supabase.from("product_images").delete().eq("id", id);
  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Falha ao remover imagem" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
