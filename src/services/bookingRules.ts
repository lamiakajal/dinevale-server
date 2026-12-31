import type { ObjectId } from "mongodb";
import { defaultBookingSettings, type BookingSettings } from "../constants/booking";
import { getDb } from "../db/client";
import type { BookingSettingsDoc } from "../types/booking";

// the saved rules of a restaurant, or the defaults if it never changed them
export async function loadBookingSettings(restaurantId: ObjectId): Promise<BookingSettings> {
  const db = await getDb();
  const saved = await db.collection<BookingSettingsDoc>("bookingSettings").findOne({ restaurantId });

  if (!saved) return defaultBookingSettings();

  return {
    timeZone: saved.timeZone,
    openingHours: saved.openingHours,
    blackoutDates: saved.blackoutDates,
    slotMinutes: saved.slotMinutes,
    bufferMinutes: saved.bufferMinutes,
    maxPartySize: saved.maxPartySize,
    bookingWindowDays: saved.bookingWindowDays,
    cutoffMinutes: saved.cutoffMinutes,
    autoConfirm: saved.autoConfirm,
  };
}
