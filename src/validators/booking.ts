import { z } from "zod";
import { SLOT_MINUTES, TABLE_AREAS } from "../constants/booking";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use the format HH:MM");

const openingHour = z
  .object({
    day: z.number().int().min(0).max(6),
    closed: z.boolean(),
    open: time,
    close: time,
  })
  .strict()
  .refine((hour) => hour.closed || hour.open < hour.close, { message: "Closing time must be after opening time" });

function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const bookingSettingsSchema = z
  .object({
    timeZone: z.string().refine(isTimeZone, "Choose a valid time zone"),
    openingHours: z
      .array(openingHour)
      .length(7)
      .refine((hours) => new Set(hours.map((hour) => hour.day)).size === 7, "Give one entry for each day of the week"),
    blackoutDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD")).max(60),
    slotMinutes: z.number().refine((value) => (SLOT_MINUTES as readonly number[]).includes(value), "Choose 60, 75, 90 or 120 minutes"),
    bufferMinutes: z.number().int().min(0).max(30),
    maxPartySize: z.number().int().min(2).max(20),
    bookingWindowDays: z.number().int().min(1).max(60),
    cutoffMinutes: z.number().int().min(0).max(1440),
    autoConfirm: z.boolean(),
  })
  .strict();

const tableFields = z.object({
  name: z.string().trim().min(1).max(40),
  capacity: z.number().int().min(1).max(20),
  area: z.enum(TABLE_AREAS),
  isActive: z.boolean(),
});

export const createTableSchema = tableFields.omit({ isActive: true }).strict();
export const updateTableSchema = tableFields.partial().strict();

export type BookingSettingsInput = z.infer<typeof bookingSettingsSchema>;
export type CreateTableInput = z.infer<typeof createTableSchema>;
export type UpdateTableInput = z.infer<typeof updateTableSchema>;
