import { z } from "zod";
import { objectIdSchema } from "./common";

const reviewSchema = z
  .object({
    targetType: z.enum(["item", "restaurant"]),
    targetId: objectIdSchema,
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(500).optional(),
  })
  .strict();

export const createReviewsSchema = z
  .object({
    orderId: objectIdSchema,
    reviews: z.array(reviewSchema).min(1).max(31),
  })
  .strict();

export const reviewListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

export type CreateReviewsInput = z.infer<typeof createReviewsSchema>;
export type ReviewListQuery = z.infer<typeof reviewListQuerySchema>;
