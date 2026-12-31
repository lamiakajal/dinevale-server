import { z } from "zod";
import { objectIdSchema } from "./common";

export const favoriteTargetSchema = z.enum(["item", "restaurant"]);

export const addFavoriteSchema = z
  .object({
    targetType: favoriteTargetSchema,
    targetId: objectIdSchema,
  })
  .strict();

export const favoriteListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(12),
});

export type AddFavoriteInput = z.infer<typeof addFavoriteSchema>;
export type FavoriteListQuery = z.infer<typeof favoriteListQuerySchema>;
