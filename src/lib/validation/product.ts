import { z } from "zod";

const baseProductShape = {
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(2000),
  priceCents: z.number().int().positive().max(10_000_000),
  originalPriceCents: z.number().int().positive().max(10_000_000).optional(),
  condition: z.enum(["new", "used"]).default("new"),
  category: z.string().min(2).max(80),
  stock: z.number().int().nonnegative().max(100_000),
  weightGrams: z.number().int().positive().max(100_000),
  lengthCm: z.number().int().positive().max(200),
  widthCm: z.number().int().positive().max(200),
  heightCm: z.number().int().positive().max(200),
  isActive: z.boolean().optional().default(true),
};

type PriceFields = { priceCents?: number; originalPriceCents?: number | null };

const withPriceRefine = <T extends z.ZodType<PriceFields>>(schema: T) =>
  schema.superRefine((val, ctx) => {
    const original = val.originalPriceCents;
    const price = val.priceCents;
    if (original !== undefined && original < price) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Preço original deve ser maior ou igual ao preço atual",
        path: ["originalPriceCents"],
      });
    }
  });

export const productInputSchema = withPriceRefine(z.object(baseProductShape));

export const productUpdateSchema = withPriceRefine(
  z.object({
    id: z.string().uuid(),
    title: baseProductShape.title.optional(),
    description: baseProductShape.description.optional(),
    priceCents: baseProductShape.priceCents.optional(),
    originalPriceCents: baseProductShape.originalPriceCents,
    condition: baseProductShape.condition,
    category: baseProductShape.category.optional(),
    stock: baseProductShape.stock.optional(),
    weightGrams: baseProductShape.weightGrams.optional(),
    lengthCm: baseProductShape.lengthCm.optional(),
    widthCm: baseProductShape.widthCm.optional(),
    heightCm: baseProductShape.heightCm.optional(),
    isActive: baseProductShape.isActive,
  })
);

export type ProductInput = z.infer<typeof productInputSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
