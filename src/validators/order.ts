import { z } from "zod";
import { ORDER_STATUSES } from "../constants/statuses";
import { objectIdSchema } from "./common";

export const lineSchema = z
  .object({
    itemId: objectIdSchema,
    variant: z.string().trim().max(40).nullable().optional(),
    addOns: z.array(z.string().trim().max(40)).max(10).default([]),
    quantity: z.number().int().min(1).max(20),
  })
  .strict();

export const createOrderSchema = z
  .object({
    restaurantId: objectIdSchema,
    items: z.array(lineSchema).min(1).max(30),
    mode: z.enum(["delivery", "pickup", "dine-in"]),
    // which table to carry it to, set from the QR code
    tableName: z.string().trim().min(1).max(20).optional(),
    scheduledFor: z.string().datetime(),
    address: z.string().trim().min(8).max(200).optional(),
    phone: z.string().trim().regex(/^[+\d][\d\s-]{6,19}$/, "Enter a valid phone number"),
    note: z.string().trim().max(300).optional(),
    useReward: z.boolean().optional(),
    paymentMethod: z.enum(["cash", "card"]).default("cash"),
  })
  .strict()
  .refine((values) => values.mode !== "delivery" || Boolean(values.address), {
    path: ["address"],
    message: "Enter a delivery address",
  })
  .refine((values) => values.mode !== "dine-in" || Boolean(values.tableName), {
    path: ["tableName"],
    message: "Scan the code on your table",
  });

export const orderListQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const vendorStatusSchema = z.object({ status: z.enum(ORDER_STATUSES) }).strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;
