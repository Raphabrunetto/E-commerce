import { z } from "zod";

export const shippingAddressSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(8),
  postalCode: z.string().min(8),
  state: z.string().min(2),
  city: z.string().min(2),
  neighborhood: z.string().min(1),
  street: z.string().min(1),
  number: z.string().min(1),
  complement: z.string().optional(),
  serviceCode: z.string().optional(),
});

export const checkoutPixSchema = z.object({
  buyerId: z.string().uuid().optional(),
  buyerEmail: z.string().email(),
  shipping: shippingAddressSchema,
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive().max(50),
      })
    )
    .min(1, "Adicione pelo menos um item"),
});

export type CheckoutPixInput = z.infer<typeof checkoutPixSchema>;
