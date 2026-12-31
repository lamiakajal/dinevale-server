import type { WithId } from "mongodb";
import { SLOT_GRID_MINUTES, type BookingSettings } from "../constants/booking";
import { getDb } from "../db/client";
import type { TableDoc } from "../types/booking";
import type { RestaurantDoc } from "../types/restaurant";
import { HttpError } from "../utils/httpError";
import { addDays, isRealDate, localDate, toMinutes, toTime, weekdayOf, zonedToUtc } from "../utils/zonedTime";
import { busyCells, cellsFor } from "./tableLocks";

export type InternalSlot = {
  time: string;
  startAt: Date;
  endAt: Date;
  freeTables: WithId<TableDoc>[];
  available: boolean;
};

export type DayAvailability =
  | { open: false; reason: string }
  | { open: true; date: string; slots: InternalSlot[] };

// works out, for one day and party size, which times still have a free table that fits
export async function dayAvailability(
  restaurant: WithId<RestaurantDoc>,
  settings: BookingSettings,
  date: string,
  partySize: number,
  now = new Date(),
): Promise<DayAvailability> {
  if (!isRealDate(date)) throw new HttpError(400, "Choose a real date");
  if (partySize > settings.maxPartySize) {
    throw new HttpError(400, `The restaurant takes bookings for up to ${settings.maxPartySize} guests online`);
  }

  const today = localDate(now, settings.timeZone);
  if (date < today) return { open: false, reason: "That day has already passed" };
  if (date > addDays(today, settings.bookingWindowDays)) {
    return { open: false, reason: `Bookings open ${settings.bookingWindowDays} days ahead` };
  }
  if (settings.blackoutDates.includes(date)) return { open: false, reason: "The restaurant is closed on this day" };

  const hours = settings.openingHours.find((entry) => entry.day === weekdayOf(date));
  if (!hours || hours.closed) return { open: false, reason: "The restaurant is closed on this day" };

  const db = await getDb();
  const tables = await db
    .collection<TableDoc>("tables")
    .find({ restaurantId: restaurant._id, isActive: true, capacity: { $gte: partySize } })
    .sort({ capacity: 1, name: 1 })
    .toArray();

  const holdMinutes = settings.slotMinutes + settings.bufferMinutes;
  const starts: number[] = [];
  for (let minutes = toMinutes(hours.open); minutes + settings.slotMinutes <= toMinutes(hours.close); minutes += SLOT_GRID_MINUTES) {
    starts.push(minutes);
  }

  const firstStart = zonedToUtc(date, toTime(starts[0] ?? 0), settings.timeZone);
  const lastEnd = new Date(zonedToUtc(date, toTime(starts[starts.length - 1] ?? 0), settings.timeZone).getTime() + holdMinutes * 60_000);
  const busy = tables.length > 0 ? await busyCells(tables.map((table) => table._id), firstStart, lastEnd) : new Map();

  const earliest = now.getTime() + settings.cutoffMinutes * 60_000;

  const slots = starts.map((minutes): InternalSlot => {
    const startAt = zonedToUtc(date, toTime(minutes), settings.timeZone);
    const cells = cellsFor(startAt, holdMinutes);
    const freeTables = tables.filter((table) => cells.every((cell) => !busy.get(table._id.toString())?.has(cell.getTime())));

    return {
      time: toTime(minutes),
      startAt,
      endAt: new Date(startAt.getTime() + settings.slotMinutes * 60_000),
      freeTables,
      available: startAt.getTime() >= earliest && freeTables.length > 0,
    };
  });

  return { open: true, date, slots };
}

export function toPublicSlots(slots: InternalSlot[]) {
  return slots.map((slot) => ({
    time: slot.time,
    startAt: slot.startAt,
    available: slot.available,
    // so the page can show "only one table left"
    tablesLeft: slot.available ? slot.freeTables.length : 0,
  }));
}
