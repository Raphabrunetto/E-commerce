import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const token = request.headers.get("x-admin-token");
  if (!token || token !== env.adminApiKey) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { userId, role } = (await request.json()) as { userId?: string; role?: string };
  if (!userId) {
    return NextResponse.json({ error: "userId é obrigatório" }, { status: 400 });
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("profiles")
    .update({ role: role === "admin" ? "admin" : "seller" })
    .eq("id", userId);

  if (error) {
    console.error(error);
    return NextResponse.json({ error: "falha ao promover usuário" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
