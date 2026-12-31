import { nextReservationStatuses } from "../constants/booking";
import type { ReservationStatus } from "../constants/statuses";
import { getDb } from "../db/client";
import type { ReservationDoc } from "../types/reservation";
import { HttpError } from "../utils/httpError";
import { assertOwner, toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import { addDays, localDate, zonedToUtc } from "../utils/zonedTime";
import type { VendorReservationQuery } from "../validators/reservation";
import { loadBookingSettings } from "./bookingRules";
import { notify } from "./notificationService";
import { toReservationDto } from "./reservationService";
import { findRestaurantByOwner } from "./restaurantService";
import { releaseLocks } from "./tableLocks";

// the table is free again once a booking is declined, cancelled, missed or finished
const FREES_THE_TABLE: ReservationStatus[] = ["declined", "cancelled", "no_show", "completed"];

export async function listVendorReservations(user: AuthUser, query: VendorReservationQuery) {
  const restaurant = await findRestaurantByOwner(user.id);
  if (!restaurant) throw new HttpError(404, "Create your restaurant profile first");

  const settings = await loadBookingSettings(restaurant._id);
  const date = query.date ?? localDate(new Date(), settings.timeZone);
  const from = zonedToUtc(date, "00:00", settings.timeZone);
  const to = zonedToUtc(addDays(date, 1), "00:00", settings.timeZone);

  const db = await getDb();
  const rows = await db
    .collection<ReservationDoc>("reservations")
    .find({ restaurantId: restaurant._id, startAt: { $gte: from, $lt: to }, ...(query.status && { status: query.status }) })
    .sort({ startAt: 1 })
    .toArray();

  const customers = await db.collection("user").find({ _id: { $in: rows.map((row) => row.customerId) } }).toArray();
  const names = new Map(customers.map((customer) => [customer._id.toString(), customer.name as string]));

  return {
    date,
    timeZone: settings.timeZone,
    items: rows.map((row) => ({ ...toReservationDto(row), customerName: names.get(row.customerId.toString()) ?? "Guest" })),
  };
}

export async function updateReservationStatus(user: AuthUser, id: string, next: ReservationStatus) {
  const db = await getDb();
  const reservations = db.collection<ReservationDoc>("reservations");
  const reservation = await reservations.findOne({ _id: toObjectId(id, "reservation id") });

  if (!reservation) throw new HttpError(404, "Booking not found");
  assertOwner(reservation.vendorId, user);

  if (!nextReservationStatuses(reservation.status).includes(next)) {
    throw new HttpError(409, `A booking that is ${reservation.status.replace("_", " ")} cannot move to ${next.replace("_", " ")}`);
  }
  if (next === "no_show" && Date.now() < reservation.startAt.getTime()) {
    throw new HttpError(409, "Wait until the booking time before marking a no-show");
  }

  const now = new Date();
  const updated = await reservations.findOneAndUpdate(
    { _id: reservation._id, status: reservation.status },
    { $set: { status: next, updatedAt: now }, $push: { statusHistory: { status: next, at: now, by: "vendor" } } },
    { returnDocument: "after" },
  );

  if (!updated) throw new HttpError(409, "This booking was just updated, refresh and try again");
  if (FREES_THE_TABLE.includes(next)) await releaseLocks(reservation._id);

  const messages: Partial<Record<ReservationStatus, { title: string; body: string }>> = {
    confirmed: { title: "Your table is confirmed", body: "The restaurant confirmed your booking." },
    declined: { title: "Your booking was declined", body: "The restaurant could not take your booking. Please try another time." },
    cancelled: { title: "Your booking was cancelled", body: "The restaurant cancelled your booking. Please contact them for details." },
  };
  const message = messages[next];
  if (message) {
    await notify(updated.customerId, { type: "reservation", ...message, link: `/reservations/${updated._id.toString()}` });
  }

  return toReservationDto(updated);
}
