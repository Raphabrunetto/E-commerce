import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { productImageUploadSchema } from "@/lib/validation/upload";
import { env } from "@/lib/env";

const BUCKET = "product-images";

function sanitizeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function POST(request: Request) {
  const supabase = createSupabaseAdminClient();
  const json = await request.json();
  const parsed = productImageUploadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { productId, fileName } = parsed.data;
  const objectPath = `${productId}/${Date.now()}-${sanitizeFileName(fileName)}`;

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUploadUrl(objectPath, {
      upsert: false,
    });

  if (error || !data) {
    console.error(error);
    return NextResponse.json({ error: "Não foi possível gerar upload assinado" }, { status: 500 });
  }

  const publicUrl = `${env.supabaseUrl}/storage/v1/object/public/${BUCKET}/${objectPath}`;

  // Opcional: cria registro da imagem atrelado ao produto.
  const { error: imgError } = await supabase.from("product_images").insert({
    product_id: productId,
    url: publicUrl,
  });

  if (imgError) {
    console.error(imgError);
    return NextResponse.json(
      { error: "Upload gerado, mas não foi possível salvar a imagem." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    uploadUrl: data.signedUrl,
    path: objectPath,
    publicUrl,
  });
}
