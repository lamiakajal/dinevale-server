import { getDb } from "../db/client";
import type { TableDoc } from "../types/booking";
import { HttpError } from "../utils/httpError";
import type { FloorQuery } from "../validators/reservation";
import { dayAvailability } from "./availabilityService";
import { loadBookingSettings } from "./bookingRules";
import { floorTables } from "./floorPlan";

export async function getFloorPlan(slug: string, query: FloorQuery) {
  const db = await getDb();
  const restaurant = await db.collection("restaurants").findOne({ slug, isActive: true, serviceModes: "dine-in" });
  if (!restaurant) throw new HttpError(404, "This restaurant does not take table bookings");

  const settings = await loadBookingSettings(restaurant._id);
  const day = await dayAvailability(restaurant as Parameters<typeof dayAvailability>[0], settings, query.date, query.partySize);
  if (!day.open) throw new HttpError(409, day.reason);

  const slot = day.slots.find((item) => item.time === query.time);
  if (!slot) throw new HttpError(400, "Choose one of the times that are offered");

  const tables = await db.collection<TableDoc>("tables").find({ restaurantId: restaurant._id, isActive: true }).sort({ name: 1 }).toArray();
  const freeIds = new Set(slot.available ? slot.freeTables.map((table) => table._id.toString()) : []);

  return {
    tables: floorTables(
      tables.map((table) => ({ id: table._id.toString(), name: table.name, capacity: table.capacity, area: table.area })),
      freeIds,
      query.partySize,
    ),
  };
}
