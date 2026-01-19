import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type ShippingItem = {
  productId: string;
  quantity: number;
};

type ProductShipping = {
  id: string;
  title: string;
  is_active: boolean;
  price_cents: number;
  weight_grams: number | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
};

export type ShippingQuote = {
  service: string;
  serviceCode?: string;
  priceCents: number;
  deliveryDays: number | null;
  raw: unknown;
};

export type FrenetItem = {
  Height: number;
  Length: number;
  Width: number;
  Weight: number;
  Quantity: number;
  SKU?: string;
};

export function normalizePostalCode(value: string) {
  return value.replace(/\D/g, "");
}

function normalizeValue(value: number, min: number) {
  if (!Number.isFinite(value)) return min;
  return Math.max(value, min);
}

function normalizeItem(product: ProductShipping, quantity: number): FrenetItem {
  if (!product.weight_grams || !product.length_cm || !product.width_cm || !product.height_cm) {
    throw new Error(`Produto sem peso/dimensoes: ${product.title}`);
  }

  const weightKg = normalizeValue(product.weight_grams / 1000, 0.3);
  const length = normalizeValue(product.length_cm, 16);
  const width = normalizeValue(product.width_cm, 11);
  const height = normalizeValue(product.height_cm, 2);

  return {
    Height: height,
    Length: length,
    Width: width,
    Weight: weightKg,
    Quantity: quantity,
    SKU: product.id,
  };
}

function parsePrice(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const normalized = value.replace(/[^\d,\.]/g, "").replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : NaN;
  }
  return NaN;
}

async function fetchFrenetQuotes(input: {
  toPostalCode: string;
  items: FrenetItem[];
  invoiceValue: number;
}) {
  if (!env.frenetToken) {
    throw new Error("Configure FRENET_TOKEN para calcular o frete.");
  }
  if (!env.shippingOriginCep) {
    throw new Error("Configure SHIPPING_ORIGIN_CEP para calcular o frete.");
  }

  const originCep = normalizePostalCode(env.shippingOriginCep);
  const destCep = normalizePostalCode(input.toPostalCode);
  if (destCep.length !== 8) {
    throw new Error("CEP de destino invalido.");
  }

  const payload: Record<string, unknown> = {
    SellerCEP: originCep,
    RecipientCEP: destCep,
    SellerCountry: "BR",
    RecipientCountry: "BR",
    ShipmentInvoiceValue: input.invoiceValue,
    ShippingItemArray: input.items,
  };

  const serviceCode = env.frenetServiceSedex?.trim();
  if (serviceCode) {
    payload.ShippingServiceCode = serviceCode;
  }

  const apiUrl = env.frenetApiUrl || "https://api.frenet.com.br/shipping/quote";
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Token: env.frenetToken,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.Message || data?.error || "Falha ao calcular o frete.";
    throw new Error(message);
  }

  const list = Array.isArray(data)
    ? data
    : data?.ShippingSevicesArray ??
      data?.ShippingSeviceArray ??
      data?.ShippingServiceArray ??
      data?.ShippingServicesArray ??
      data?.shippingSevicesArray ??
      data?.shippingSeviceArray ??
      data?.shippingServiceArray ??
      data?.services ??
      data?.Services ??
      [];

  if (!Array.isArray(list) || list.length === 0) {
    console.error("Frenet sem retorno de servicos:", data);
    const rawMessage = String(data?.Message ?? "");
    const message =
      rawMessage.toLowerCase() === "nonshippingservice"
        ? "Nenhum servico habilitado na Frenet. Habilite um servico valido ou limpe FRENET_SERVICE_SEDEX."
        : rawMessage || "Nenhuma opcao de frete retornada.";
    throw new Error(message);
  }

  const quotes: ShippingQuote[] = [];
  for (const service of list) {
    if (service?.Error) {
      continue;
    }
    const priceRaw =
      service?.ShippingPrice ??
      service?.ShippingPriceOriginal ??
      service?.ShippingPriceWithDiscount ??
      service?.Price ??
      service?.ServicePrice;
    const price = parsePrice(priceRaw);
    if (!Number.isFinite(price)) {
      continue;
    }
    const deliveryRaw =
      service?.DeliveryTime ??
      service?.DeliveryTimeBusinessDays ??
      service?.DeliveryTimeMax ??
      service?.DeliveryTimeMin;
    const deliveryDays = Number.isFinite(Number(deliveryRaw)) ? Number(deliveryRaw) : null;
    quotes.push({
      service: service?.ServiceDescription ?? service?.ServiceName ?? "Servico",
      serviceCode: service?.ServiceCode ? String(service.ServiceCode) : undefined,
      priceCents: Math.round(price * 100),
      deliveryDays,
      raw: service,
    });
  }

  if (quotes.length === 0) {
    throw new Error("Nenhuma opcao de frete retornada.");
  }

  return quotes.sort((a, b) => a.priceCents - b.priceCents);
}

export async function getShippingQuotes(input: { toPostalCode: string; items: ShippingItem[] }) {
  const supabase = createSupabaseAdminClient();
  const productIds = [...new Set(input.items.map((item) => item.productId))];
  const { data, error } = await supabase
    .from("products")
    .select("id,title,is_active,price_cents,weight_grams,length_cm,width_cm,height_cm")
    .in("id", productIds);

  if (error) {
    console.error(error);
    throw new Error("Erro ao buscar produtos para frete.");
  }

  const products = new Map<string, ProductShipping>();
  (data ?? []).forEach((product) => {
    products.set(product.id, product as ProductShipping);
  });

  const items: FrenetItem[] = [];
  let invoiceValue = 0;

  for (const item of input.items) {
    const product = products.get(item.productId);
    if (!product || !product.is_active) {
      throw new Error("Produto inativo ou inexistente para frete.");
    }
    items.push(normalizeItem(product, item.quantity));
    invoiceValue += (product.price_cents * item.quantity) / 100;
  }

  return fetchFrenetQuotes({
    toPostalCode: input.toPostalCode,
    items,
    invoiceValue,
  });
}

export async function getSelectedQuote(input: {
  toPostalCode: string;
  items: ShippingItem[];
  serviceCode?: string | null;
}) {
  const quotes = await getShippingQuotes({ toPostalCode: input.toPostalCode, items: input.items });
  if (!input.serviceCode) {
    return quotes[0];
  }
  const match = quotes.find((quote) => quote.serviceCode === input.serviceCode);
  if (!match) {
    throw new Error("Servico selecionado nao esta disponivel.");
  }
  return match;
}
