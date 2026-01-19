import { NextResponse } from "next/server";
import { z } from "zod";
import { getShippingQuotes, normalizePostalCode } from "@/lib/shipping/sedex";

export const runtime = "nodejs";

const shippingQuoteSchema = z.object({
  postalCode: z.string().min(8),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive().max(50),
      })
    )
    .min(1),
});

export async function POST(request: Request) {
  try {
    const body = shippingQuoteSchema.parse(await request.json());
    const quotes = await getShippingQuotes({
      toPostalCode: normalizePostalCode(body.postalCode),
      items: body.items,
    });
    return NextResponse.json({ quotes });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao calcular frete." },
      { status: 400 }
    );
  }
}
