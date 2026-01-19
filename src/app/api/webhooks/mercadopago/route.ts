import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getPaymentInfo } from "@/lib/payments/mercadopago";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const supabase = createSupabaseAdminClient();

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch (error) {
    console.error("Webhook MP: invalid JSON", error);
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const data = (payload["data"] as Record<string, unknown> | undefined) ?? {};
  const paymentIdRaw =
    (typeof data.id === "string" || typeof data.id === "number" ? data.id : undefined) ??
    (typeof payload["id"] === "string" || typeof payload["id"] === "number"
      ? payload["id"]
      : undefined) ??
    (typeof payload["data.id"] === "string" || typeof payload["data.id"] === "number"
      ? payload["data.id"]
      : undefined);

  const paymentId = paymentIdRaw ? String(paymentIdRaw) : null;
  if (!paymentId) {
    return NextResponse.json({ error: "payment id ausente" }, { status: 400 });
  }

  const payment = await getPaymentInfo(paymentId);
  if (!payment.orderId) {
    return NextResponse.json({ error: "pedido não associado no metadata" }, { status: 404 });
  }

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("status")
    .eq("id", payment.orderId)
    .single();

  if (orderError || !order) {
    console.error(orderError);
    return NextResponse.json({ error: "pedido não encontrado" }, { status: 404 });
  }

  // Idempotência: se já processado, apenas confirma.
  if (order.status === "paid" && payment.status === "approved") {
    return NextResponse.json({ received: true, alreadyProcessed: true });
  }

  if (payment.status === "approved") {
    const { data: items, error: itemsError } = await supabase
      .from("order_items")
      .select("product_id, quantity")
      .eq("order_id", payment.orderId);

    if (itemsError || !items) {
      console.error(itemsError);
      return NextResponse.json({ error: "itens não encontrados" }, { status: 404 });
    }

    for (const item of items) {
      const { data: product } = await supabase
        .from("products")
        .select("stock")
        .eq("id", item.product_id)
        .single();

      if (product) {
        const newStock = Math.max(0, product.stock - item.quantity);
        await supabase.from("products").update({ stock: newStock }).eq("id", item.product_id);
        await supabase.from("inventory_movements").insert({
          product_id: item.product_id,
          delta: -item.quantity,
          reason: "sale",
        });
      }
    }

    await supabase
      .from("orders")
      .update({ status: "paid", payment_reference: payment.id })
      .eq("id", payment.orderId);

    return NextResponse.json({ received: true, status: "paid" });
  }

  if (payment.status === "cancelled" || payment.status === "rejected") {
    await supabase
      .from("orders")
      .update({ status: "canceled", payment_reference: payment.id })
      .eq("id", payment.orderId);

    return NextResponse.json({ received: true, status: "canceled" });
  }

  return NextResponse.json({ received: true, status: payment.status });
}
