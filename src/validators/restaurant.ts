import { z } from "zod";
import { SERVICE_MODES } from "../constants/menu";
import { objectIdSchema } from "./common";

const fields = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
  cuisineIds: z.array(objectIdSchema).min(1).max(5),
  logo: z.string().url().nullable().optional(),
  cover: z.string().url().nullable().optional(),
  area: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  serviceModes: z.array(z.enum(SERVICE_MODES)).min(1),
});

export const createRestaurantSchema = fields.strict();
export const updateRestaurantSchema = fields.partial().strict();

export type CreateRestaurantInput = z.infer<typeof createRestaurantSchema>;
export type UpdateRestaurantInput = z.infer<typeof updateRestaurantSchema>;
