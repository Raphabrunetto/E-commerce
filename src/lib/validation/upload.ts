import { z } from "zod";

export const productImageUploadSchema = z.object({
  productId: z.string().uuid(),
  fileName: z.string().min(3).max(200),
  contentType: z.string().regex(/^image\//, "Apenas imagens são permitidas"),
});

export type ProductImageUploadInput = z.infer<typeof productImageUploadSchema>;
