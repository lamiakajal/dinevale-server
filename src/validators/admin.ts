import { z } from "zod";
import { ROLES } from "../constants/roles";

export const adminUsersQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  role: z.enum(ROLES).optional(),
  blocked: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const blockUserSchema = z.object({ blocked: z.boolean() }).strict();

export const adminRestaurantsQuerySchema = z.object({
  approval: z.enum(["pending", "approved", "rejected"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export const restaurantActionSchema = z.object({ action: z.enum(["approve", "reject", "verify", "unverify"]) }).strict();
