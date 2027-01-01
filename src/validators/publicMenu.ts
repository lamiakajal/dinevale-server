import { z } from "zod";
import { DIETARY_TAGS } from "../constants/menu";

export const SORT_OPTIONS = ["newest", "price_asc", "price_desc", "rating", "featured", "popular"] as const;

// "a,b,c" in the query string becomes a short list
const list = z
  .string()
  .trim()
  .optional()
  .transform((value) =>
    value
      ? value
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean)
          .slice(0, 10)
      : undefined,
  );

export const menuSearchSchema = z.object({
  search: z.string().trim().max(80).optional(),
  category: list,
  cuisine: list,
  dietary: list.pipe(z.array(z.enum(DIETARY_TAGS)).optional()),
  location: z.string().trim().max(80).optional(),
  restaurant: z.string().trim().max(100).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(SORT_OPTIONS).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export type MenuSearchQuery = z.infer<typeof menuSearchSchema>;
