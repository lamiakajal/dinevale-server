import { z } from "zod";
import { SERVICE_MODES } from "../constants/menu";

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

export const restaurantSearchSchema = z.object({
  search: z.string().trim().max(80).optional(),
  cuisine: list,
  location: z.string().trim().max(80).optional(),
  mode: z.enum(SERVICE_MODES).optional(),
  sort: z.enum(["featured", "name", "newest"]).default("featured"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export type RestaurantSearchQuery = z.infer<typeof restaurantSearchSchema>;
