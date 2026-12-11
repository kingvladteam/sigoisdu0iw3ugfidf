import { z } from "zod";

export const CART_STORAGE_KEY = "ingigerda_cart_v1";
const storedItem = z.object({
  key: z.string().min(1).optional(),
  slug: z.string().min(1),
  title: z.string().min(1),
  variant: z.string().optional(),
  price: z.string(),
  priceValue: z.number().finite().positive(),
  cover: z.string(),
  qty: z.number().int().min(1).max(99),
});

export function restoreCart(raw: string | null) {
  if (!raw) return [];
  try {
    const parsed = z.array(storedItem).max(20).safeParse(JSON.parse(raw));
    if (!parsed.success) return [];
    return parsed.data.map((item) => ({ ...item, key: item.key ?? (item.variant ? `${item.slug}::${item.variant}` : item.slug) }));
  } catch {
    return [];
  }
}