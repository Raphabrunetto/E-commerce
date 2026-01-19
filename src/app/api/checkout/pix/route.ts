import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createPixPayment } from "@/lib/payments/mercadopago";
import { checkoutPixSchema } from "@/lib/validation/checkout";
import { getSelectedQuote, normalizePostalCode } from "@/lib/shipping/sedex";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = checkoutPixSchema.parse(await request.json());
    const supabase = createSupabaseAdminClient();

    const productIds = [...new Set(body.items.map((item) => item.productId))];

    const { data: products, error: productsError } = await supabase
      .from("products")
      .select("id, price_cents, stock, is_active, title")
      .in("id", productIds);

    if (productsError) {
      console.error(productsError);
      return NextResponse.json({ error: "Erro ao buscar produtos" }, { status: 500 });
    }

    if (!products || products.length !== productIds.length) {
      return NextResponse.json(
        { error: "Algum produto não foi encontrado ou está inativo." },
        { status: 400 }
      );
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    for (const item of body.items) {
      const product = productMap.get(item.productId);
      if (!product || !product.is_active) {
        return NextResponse.json(
          { error: "Produto inativo ou não encontrado." },
          { status: 400 }
        );
      }
      if (product.stock < item.quantity) {
        return NextResponse.json(
          { error: `Estoque insuficiente para ${product.title}.` },
          { status: 400 }
        );
      }
    }

    const subtotalCents = body.items.reduce((acc, item) => {
      const product = productMap.get(item.productId)!;
      return acc + product.price_cents * item.quantity;
    }, 0);

    const shippingQuote = await getSelectedQuote({
      toPostalCode: normalizePostalCode(body.shipping.postalCode),
      items: body.items,
      serviceCode: body.shipping.serviceCode ?? null,
    });

    const totalCents = subtotalCents + shippingQuote.priceCents;

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        buyer_id: body.buyerId ?? null,
        total_cents: totalCents,
        shipping_fee_cents: shippingQuote.priceCents,
        shipping_method: "frenet",
        shipping_service: shippingQuote.service,
        shipping_name: body.shipping.name,
        shipping_phone: body.shipping.phone,
        shipping_postal_code: normalizePostalCode(body.shipping.postalCode),
        shipping_state: body.shipping.state,
        shipping_city: body.shipping.city,
        shipping_neighborhood: body.shipping.neighborhood,
        shipping_street: body.shipping.street,
        shipping_number: body.shipping.number,
        shipping_complement: body.shipping.complement ?? null,
        shipping_quote: shippingQuote.raw ?? null,
        currency: "BRL",
        status: "pending",
        payment_provider: "pix",
      })
      .select("id")
      .single();

    if (orderError || !order) {
      console.error(orderError);
      return NextResponse.json({ error: "Erro ao criar pedido" }, { status: 500 });
    }

    const { error: itemsError } = await supabase.from("order_items").insert(
      body.items.map((item) => {
        const product = productMap.get(item.productId)!;
        return {
          order_id: order.id,
          product_id: item.productId,
          quantity: item.quantity,
          unit_price_cents: product.price_cents,
        };
      })
    );

    if (itemsError) {
      console.error(itemsError);
      return NextResponse.json({ error: "Erro ao salvar itens do pedido" }, { status: 500 });
    }

    const pix = await createPixPayment({
      orderId: order.id,
      amountCents: totalCents,
      description: `Pedido ${order.id}`,
      payerEmail: body.buyerEmail,
      notificationUrl: `${env.siteUrl}/api/webhooks/mercadopago`,
    });

    const { error: updateError } = await supabase
      .from("orders")
      .update({
        payment_reference: pix.paymentId,
        payment_qr_url: pix.qrCodeBase64 ?? null,
        payment_copy_paste: pix.copyAndPaste ?? pix.qrCode,
      })
      .eq("id", order.id);

    if (updateError) {
      console.error(updateError);
      return NextResponse.json(
        { error: "Pagamento criado, mas não foi possível salvar dados do Pix." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      orderId: order.id,
      status: "pending",
      totalCents,
      shippingFeeCents: shippingQuote.priceCents,
      pix: {
        qrCode: pix.qrCode,
        qrCodeBase64: pix.qrCodeBase64,
        copyAndPaste: pix.copyAndPaste ?? pix.qrCode,
      },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Erro inesperado ao criar checkout Pix.",
      },
      { status: 500 }
    );
  }
}
