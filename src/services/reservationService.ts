import { orderTotals, priceDishes } from "./orderPricing";
import { ObjectId, type WithId } from "mongodb";
import { ACTIVE_RESERVATION_STATUSES, LARGE_PARTY_SIZE } from "../constants/booking";
import { getDb } from "../db/client";
import type { ReservationDoc } from "../types/reservation";
import type { RestaurantDoc } from "../types/restaurant";
import { HttpError } from "../utils/httpError";
import { assertOwner, toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import type { AvailabilityQuery, CreateReservationInput, ReservationListQuery } from "../validators/reservation";
import { dayAvailability, toPublicSlots } from "./availabilityService";
import { loadBookingSettings } from "./bookingRules";
import { notify } from "./notificationService";
import { cellsFor, releaseLocks, tryLockTable } from "./tableLocks";

async function reservationsCollection() {
  const db = await getDb();
  return db.collection<ReservationDoc>("reservations");
}

export function toReservationDto(reservation: WithId<ReservationDoc>) {
  return {
    id: reservation._id.toString(),
    restaurantId: reservation.restaurantId.toString(),
    tableName: reservation.tableName,
    startAt: reservation.startAt,
    endAt: reservation.endAt,
    partySize: reservation.partySize,
    seating: reservation.seating,
    phone: reservation.phone,
    notes: reservation.notes,
    status: reservation.status,
    statusHistory: reservation.statusHistory,
    timeZone: reservation.timeZone,
    preorder: (reservation.preorder ?? []).map((line) => ({ ...line, itemId: line.itemId.toString() })),
    preorderTotal: reservation.preorderTotal ?? 0,
    createdAt: reservation.createdAt,
  };
}

async function findDineInRestaurant(filter: { _id: ObjectId } | { slug: string }) {
  const db = await getDb();
  const restaurant = await db.collection<RestaurantDoc>("restaurants").findOne({ ...filter, isActive: true });

  if (!restaurant) throw new HttpError(404, "Restaurant not found");
  if (!restaurant.serviceModes.includes("dine-in")) throw new HttpError(400, "This restaurant does not take table bookings");

  return restaurant;
}

// public, shows which times are free for a day and a party size
export async function getRestaurantAvailability(slug: string, query: AvailabilityQuery) {
  const restaurant = await findDineInRestaurant({ slug });
  const settings = await loadBookingSettings(restaurant._id);
  const result = await dayAvailability(restaurant, settings, query.date, query.partySize);

  const limits = {
    timeZone: settings.timeZone,
    maxPartySize: settings.maxPartySize,
    bookingWindowDays: settings.bookingWindowDays,
    cutoffMinutes: settings.cutoffMinutes,
  };

  if (!result.open) return { open: false, reason: result.reason, date: query.date, ...limits };
  return { open: true, date: result.date, partySize: query.partySize, slots: toPublicSlots(result.slots), ...limits };
}

export async function createReservation(user: AuthUser, input: CreateReservationInput) {
  const customerId = toObjectId(user.id);
  const restaurant = await findDineInRestaurant({ _id: toObjectId(input.restaurantId) });

  if (restaurant.ownerId.equals(customerId)) throw new HttpError(403, "You cannot book a table at your own restaurant");

  const settings = await loadBookingSettings(restaurant._id);
  const result = await dayAvailability(restaurant, settings, input.date, input.partySize);

  if (!result.open) throw new HttpError(409, result.reason);

  const slot = result.slots.find((item) => item.time === input.time);
  if (!slot) throw new HttpError(400, "Choose one of the times that are offered");
  if (!slot.available) throw new HttpError(409, "That time is no longer available, please choose another");

  const reservations = await reservationsCollection();

  // one person cannot hold two tables at the same time, anywhere
  const clash = await reservations.findOne({
    customerId,
    status: { $in: ACTIVE_RESERVATION_STATUSES },
    startAt: { $lt: slot.endAt },
    endAt: { $gt: slot.startAt },
  });
  if (clash) throw new HttpError(409, "You already have a booking at that time");

  const candidates = slot.freeTables.filter((table) =>
    input.tableId ? table._id.toString() === input.tableId : input.seating === "any" || table.area === input.seating,
  );
  if (candidates.length === 0) {
    throw new HttpError(409, input.tableId ? "That table was just taken, please pick another" : "There is no table in that area at this time");
  }

  // priced before a table is locked, so a dish that has gone does not hold one
  const preorder = input.preorder?.length ? await priceDishes(restaurant._id, input.preorder) : [];

  const reservationId = new ObjectId();
  const cells = cellsFor(slot.startAt, settings.slotMinutes + settings.bufferMinutes);

  // the smallest table that fits comes first, and the lock decides if two guests race for the same one
  let table: (typeof candidates)[number] | null = null;
  for (const candidate of candidates) {
    if (await tryLockTable(candidate._id, cells, reservationId)) {
      table = candidate;
      break;
    }
  }
  if (!table) throw new HttpError(409, "That time was just taken, please choose another");

  const now = new Date();
  const status = settings.autoConfirm && input.partySize < LARGE_PARTY_SIZE ? "confirmed" : "pending";
  const doc: ReservationDoc = {
    restaurantId: restaurant._id,
    vendorId: restaurant.ownerId,
    customerId,
    tableId: table._id,
    tableName: table.name,
    startAt: slot.startAt,
    endAt: slot.endAt,
    partySize: input.partySize,
    seating: table.area,
    phone: input.phone,
    notes: input.notes ?? "",
    preorder,
    preorderTotal: orderTotals(preorder, "dine-in").total,
    status,
    statusHistory: [{ status, at: now, by: "customer" }],
    timeZone: settings.timeZone,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await reservations.insertOne({ _id: reservationId, ...doc });
  } catch (error) {
    await releaseLocks(reservationId);
    throw error;
  }

  const reservation = toReservationDto({ _id: reservationId, ...doc });

  await notify(doc.vendorId, {
    type: "reservation",
    title: status === "confirmed" ? "New booking" : "New booking request",
    body: `A table for ${doc.partySize} was ${status === "confirmed" ? "booked" : "requested"}${status === "pending" ? ", please confirm or decline it" : ""}.`,
    link: "/dashboard/vendor/reservations",
  });
  if (status === "confirmed") {
    await notify(customerId, {
      type: "reservation",
      title: "Your table is confirmed",
      body: `Your table for ${doc.partySize} is booked.`,
      link: `/reservations/${reservation.id}`,
    });
  }

  return reservation;
}

async function findMyReservation(user: AuthUser, id: string) {
  const reservations = await reservationsCollection();
  const reservation = await reservations.findOne({ _id: toObjectId(id, "reservation id") });

  if (!reservation) throw new HttpError(404, "Booking not found");
  assertOwner(reservation.customerId, user);

  return reservation;
}

async function restaurantNames(ids: ObjectId[]) {
  const db = await getDb();
  const restaurants = await db.collection<RestaurantDoc>("restaurants").find({ _id: { $in: ids } }).toArray();
  return new Map(restaurants.map((restaurant) => [restaurant._id.toString(), { name: restaurant.name, slug: restaurant.slug }]));
}

export async function listMyReservations(user: AuthUser, query: ReservationListQuery) {
  const reservations = await reservationsCollection();
  const filter = { customerId: toObjectId(user.id), ...(query.status && { status: query.status }) };

  const total = await reservations.countDocuments(filter);
  const rows = await reservations
    .find(filter)
    .sort({ startAt: -1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .toArray();

  const restaurants = await restaurantNames(rows.map((row) => row.restaurantId));

  return {
    items: rows.map((row) => ({ ...toReservationDto(row), restaurant: restaurants.get(row.restaurantId.toString()) ?? null })),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getMyReservation(user: AuthUser, id: string) {
  const reservation = await findMyReservation(user, id);
  const restaurants = await restaurantNames([reservation.restaurantId]);

  return { ...toReservationDto(reservation), restaurant: restaurants.get(reservation.restaurantId.toString()) ?? null };
}

export async function cancelMyReservation(user: AuthUser, id: string) {
  const reservation = await findMyReservation(user, id);
  const settings = await loadBookingSettings(reservation.restaurantId);

  if (!["pending", "confirmed"].includes(reservation.status)) {
    throw new HttpError(409, "Only a pending or confirmed booking can be cancelled");
  }
  if (Date.now() > reservation.startAt.getTime() - settings.cutoffMinutes * 60_000) {
    throw new HttpError(409, "It is too close to the booking time to cancel online, please call the restaurant");
  }

  const reservations = await reservationsCollection();
  const now = new Date();

  const updated = await reservations.findOneAndUpdate(
    { _id: reservation._id, status: { $in: ["pending", "confirmed"] } },
    { $set: { status: "cancelled", updatedAt: now }, $push: { statusHistory: { status: "cancelled", at: now, by: "customer" } } },
    { returnDocument: "after" },
  );

  if (!updated) throw new HttpError(409, "This booking was just updated, refresh and try again");

  // the table is free for someone else again
  await releaseLocks(reservation._id);

  await notify(updated.vendorId, {
    type: "reservation",
    title: "A booking was cancelled",
    body: `A guest cancelled a table for ${updated.partySize}.`,
    link: "/dashboard/vendor/reservations",
  });

  return toReservationDto(updated);
}
