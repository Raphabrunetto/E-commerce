import { MercadoPagoConfig, Payment } from "mercadopago";
import { env } from "@/lib/env";

let client: MercadoPagoConfig | null = null;

function getClient() {
  if (!env.mercadopagoAccessToken) {
    throw new Error("MERCADOPAGO_ACCESS_TOKEN is not set");
  }
  if (!client) {
    client = new MercadoPagoConfig({
      accessToken: env.mercadopagoAccessToken,
    });
  }
  return client;
}

export type PixPaymentResult = {
  paymentId: string;
  qrCode: string;
  qrCodeBase64?: string;
  copyAndPaste?: string;
};

export async function createPixPayment(params: {
  orderId: string;
  amountCents: number;
  description: string;
  payerEmail: string;
  notificationUrl: string;
}): Promise<PixPaymentResult> {
  const client = getClient();
  const payment = await new Payment(client).create({
    body: {
      transaction_amount: Number((params.amountCents / 100).toFixed(2)),
      description: params.description,
      payment_method_id: "pix",
      notification_url: params.notificationUrl,
      payer: {
        email: params.payerEmail,
      },
      metadata: {
        orderId: params.orderId,
      },
    },
  });

  const tx = payment.point_of_interaction?.transaction_data;

  if (!tx?.qr_code) {
    throw new Error("Mercado Pago did not return QR data for Pix.");
  }

  return {
    paymentId: String(payment.id),
    qrCode: tx.qr_code,
    qrCodeBase64: tx.qr_code_base64,
    copyAndPaste: tx.qr_code,
  };
}

export async function getPaymentInfo(paymentId: string) {
  const client = getClient();
  const payment = await new Payment(client).get({ id: paymentId });

  return {
    id: String(payment.id),
    status: payment.status,
    orderId: typeof payment.metadata?.orderId === "string" ? payment.metadata.orderId : undefined,
    raw: payment,
  };
}
