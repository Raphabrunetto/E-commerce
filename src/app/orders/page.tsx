import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default async function OrdersPage() {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-10 text-slate-200">
        <h1 className="text-2xl font-semibold text-slate-50">Seus pedidos</h1>
        <p className="mt-2 text-sm text-slate-300">
          Faca login para ver o historico de pedidos.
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

  const { data: orders, error } = await supabase
    .from("orders")
    .select("id,status,total_cents,created_at,order_items(quantity,product:products(title))")
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-10 text-slate-200">
        <p className="text-amber-300">Erro ao carregar pedidos.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10 text-slate-200">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-50">Seus pedidos</h1>
        <Link
          href="/#catalogo"
          className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 hover:border-white/30 hover:bg-white/10"
        >
          Voltar ao catalogo
        </Link>
      </div>

      {!orders || orders.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-slate-300">
          Nenhum pedido encontrado.
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => {
            const itemsCount = order.order_items?.reduce(
              (acc, item) => acc + (item.quantity ?? 0),
              0
            );
            return (
              <Link
                key={order.id}
                href={`/orders/${order.id}`}
                className="block rounded-2xl border border-white/10 bg-white/5 p-4 transition hover:border-white/30"
              >
                <div className="flex items-center justify-between">
                  <div className="text-sm text-slate-400">Pedido</div>
                  <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-200">
                    {order.status}
                  </span>
                </div>
                <div className="mt-2 text-lg font-semibold text-slate-50">{order.id}</div>
                <div className="mt-2 flex items-center justify-between text-sm text-slate-300">
                  <span>{itemsCount ?? 0} itens</span>
                  <span className="text-slate-50">{formatPrice(order.total_cents)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
