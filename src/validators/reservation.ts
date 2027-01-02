import { z } from "zod";
import { lineSchema } from "./order";
import { RESERVATION_STATUSES } from "../constants/statuses";
import { objectIdSchema } from "./common";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use the format HH:MM");

export const availabilityQuerySchema = z.object({
  date,
  partySize: z.coerce.number().int().min(1).max(20),
});

export const floorQuerySchema = availabilityQuerySchema.extend({ time });

export const createReservationSchema = z
  .object({
    restaurantId: objectIdSchema,
    date,
    time,
    partySize: z.number().int().min(1).max(20),
    seating: z.enum(["any", "indoor", "outdoor", "bar"]).default("any"),
    phone: z.string().trim().regex(/^[+\d][\d\s-]{6,19}$/, "Enter a valid phone number"),
    notes: z.string().trim().max(300).optional(),
    // set when the guest picks a table on the floor plan
    tableId: objectIdSchema.optional(),
    // food to have ready, paid for at the restaurant
    preorder: z.array(lineSchema).max(15).optional(),
  })
  .strict();

export const reservationListQuerySchema = z.object({
  status: z.enum(RESERVATION_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const vendorReservationQuerySchema = z.object({
  date: date.optional(),
  status: z.enum(RESERVATION_STATUSES).optional(),
});

export const reservationStatusSchema = z.object({ status: z.enum(RESERVATION_STATUSES) }).strict();

export type FloorQuery = z.infer<typeof floorQuerySchema>;
export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
export type CreateReservationInput = z.infer<typeof createReservationSchema>;
export type ReservationListQuery = z.infer<typeof reservationListQuerySchema>;
export type VendorReservationQuery = z.infer<typeof vendorReservationQuerySchema>;
