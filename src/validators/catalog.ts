import { z } from "zod";

const name = z.string().trim().min(2).max(60);
const image = z.string().trim().max(300).nullable();
const sortOrder = z.number().int().min(0).max(1000);

export const createCatalogSchema = z
  .object({
    name,
    image: image.optional(),
    sortOrder: sortOrder.optional(),
  })
  .strict();

export const updateCatalogSchema = z
  .object({
    name,
    image,
    sortOrder,
    isActive: z.boolean(),
  })
  .partial()
  .strict();
