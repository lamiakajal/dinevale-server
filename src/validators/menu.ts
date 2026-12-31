import { z } from "zod";
import { DIETARY_TAGS } from "../constants/menu";
import { MENU_ITEM_STATUSES } from "../constants/statuses";
import { objectIdSchema } from "./common";

const option = z.object({
  name: z.string().trim().min(1).max(40),
  price: z.number().min(0).max(500),
});

const fields = z.object({
  itemName: z.string().trim().min(2).max(80),
  categoryId: objectIdSchema,
  cuisineId: objectIdSchema,
  description: z.string().trim().min(10).max(600),
  price: z.number().min(0.5).max(500),
  location: z.string().trim().min(2).max(120).optional(),
  images: z.array(z.string().url()).min(1).max(5),
  variants: z.array(option).max(5).optional(),
  addOns: z.array(option).max(10).optional(),
  dietaryTags: z.array(z.enum(DIETARY_TAGS)).max(6).optional(),
  prepTimeMinutes: z.number().int().min(1).max(180).nullable().optional(),
});

export const createMenuItemSchema = fields.strict();
export const updateMenuItemSchema = fields.partial().extend({ isAvailable: z.boolean().optional() }).strict();

export const adminMenuQuerySchema = z.object({
  status: z.enum(MENU_ITEM_STATUSES).optional(),
  search: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const setStatusSchema = z.object({ status: z.enum(MENU_ITEM_STATUSES) }).strict();

export type CreateMenuItemInput = z.infer<typeof createMenuItemSchema>;
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>;
