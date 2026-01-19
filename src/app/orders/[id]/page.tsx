import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type OrderItem = {
  quantity: number;
  unit_price_cents: number;
  product: { title: string; slug: string } | null;
};

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default async function OrderStatusPage({ params }: { params: { id: string } }) {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-10 text-slate-200">
        <h1 className="text-2xl font-semibold text-slate-50">Status do pedido</h1>
        <p className="mt-2 text-sm text-slate-300">
          Faca login para acompanhar o pedido.
        </p>
        <Link
          href="/login"
          className="mt-4 inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 hover:border-white/30 hover:bg-white/10"
        >
          Entrar
        </Link>
      </div>
    );
  }

  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "id,status,total_cents,shipping_fee_cents,shipping_method,shipping_service,shipping_name,shipping_phone,shipping_postal_code,shipping_state,shipping_city,shipping_neighborhood,shipping_street,shipping_number,shipping_complement,created_at,payment_qr_url,payment_copy_paste,order_items(quantity,unit_price_cents,product:products(title,slug))"
    )
    .eq("id", params.id)
    .maybeSingle();

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-10 text-slate-200">
        <p className="text-amber-300">Erro ao carregar pedido.</p>
      </div>
    );
  }

  if (!order) {
    notFound();
  }

  const items = (order.order_items ?? []) as OrderItem[];
  const itemsTotal = items.reduce(
    (acc, item) => acc + item.unit_price_cents * item.quantity,
    0
  );
  const shippingFee = order.shipping_fee_cents ?? 0;
  const qrSrc = order.payment_qr_url
    ? order.payment_qr_url.startsWith("data:")
      ? order.payment_qr_url
      : `data:image/png;base64,${order.payment_qr_url}`
    : null;

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm text-slate-400">Pedido</div>
          <h1 className="text-2xl font-semibold text-slate-50">{order.id}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-200">
            {order.status}
          </span>
          <Link
            href="/orders"
            className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 hover:border-white/30 hover:bg-white/10"
          >
            Voltar
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <div className="text-lg font-semibold text-slate-50">Itens</div>
          <div className="mt-4 space-y-3 text-sm text-slate-300">
            {items.map((item, index) => (
              <div key={`${item.product?.slug ?? "item"}-${index}`} className="flex items-center justify-between">
                <div>
                  <div className="text-slate-50">{item.product?.title ?? "Produto"}</div>
                  <div className="text-xs text-slate-400">
                    {item.quantity} x {formatPrice(item.unit_price_cents)}
                  </div>
                </div>
                <div className="text-slate-50">
                  {formatPrice(item.unit_price_cents * item.quantity)}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-sm text-slate-300">
            <div className="flex items-center justify-between">
              <span>Subtotal</span>
              <span>{formatPrice(itemsTotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Frete</span>
              <span>{shippingFee ? formatPrice(shippingFee) : "A calcular"}</span>
            </div>
            <div className="flex items-center justify-between text-base font-semibold text-slate-50">
              <span>Total</span>
              <span>{formatPrice(order.total_cents)}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <div className="text-lg font-semibold text-slate-50">Pagamento</div>
          {order.status === "paid" ? (
            <p className="mt-3 text-sm text-emerald-300">Pagamento confirmado.</p>
          ) : (
            <p className="mt-3 text-sm text-slate-300">Aguardando pagamento.</p>
          )}
          {qrSrc && (
            <div className="mt-4 flex items-center gap-4">
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
                <Image src={qrSrc} alt="QR Code Pix" width={160} height={160} />
              </div>
              <div className="flex-1">
                <div className="text-xs text-slate-400">Copia e cola</div>
                <div className="mt-2 rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-xs text-slate-200 break-all">
                  {order.payment_copy_paste ?? "Codigo indisponivel."}
                </div>
              </div>
            </div>
          )}
          {order.shipping_postal_code && (
            <div className="mt-4 rounded-xl border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-300">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Entrega</div>
              <div className="mt-2 text-slate-50">{order.shipping_name}</div>
              <div className="text-xs text-slate-400">{order.shipping_phone}</div>
              <div className="mt-2 text-xs text-slate-300">
                {order.shipping_street}, {order.shipping_number}
                {order.shipping_complement ? ` - ${order.shipping_complement}` : ""}
              </div>
              <div className="text-xs text-slate-300">
                {order.shipping_neighborhood} - {order.shipping_city}/{order.shipping_state}
              </div>
              <div className="text-xs text-slate-300">CEP: {order.shipping_postal_code}</div>
              <div className="mt-2 text-xs text-slate-400">
                {order.shipping_service ?? order.shipping_method ?? "Frete"}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
