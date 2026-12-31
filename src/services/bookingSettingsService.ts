import type { Collection } from "mongodb";
import { defaultBookingSettings } from "../constants/booking";
import { getDb } from "../db/client";
import type { BookingSettingsDoc } from "../types/booking";
import { HttpError } from "../utils/httpError";
import type { AuthUser } from "../utils/requestUser";
import type { BookingSettingsInput } from "../validators/booking";
import { findRestaurantByOwner } from "./restaurantService";

async function getCollection(): Promise<Collection<BookingSettingsDoc>> {
  const db = await getDb();
  return db.collection<BookingSettingsDoc>("bookingSettings");
}

// booking rules only make sense for a restaurant that has dine-in turned on
export async function requireDineInRestaurant(user: AuthUser) {
  const restaurant = await findRestaurantByOwner(user.id);

  if (!restaurant) throw new HttpError(404, "Create your restaurant profile first");
  if (!restaurant.serviceModes.includes("dine-in")) {
    throw new HttpError(400, "Turn on dine-in for your restaurant before setting up bookings");
  }

  return restaurant;
}

export async function getBookingSettings(user: AuthUser) {
  const restaurant = await requireDineInRestaurant(user);
  const collection = await getCollection();
  const saved = await collection.findOne({ restaurantId: restaurant._id });

  if (!saved) return { ...defaultBookingSettings(), isDefault: true };

  const { restaurantId: _restaurantId, createdAt: _createdAt, updatedAt: _updatedAt, _id, ...settings } = saved;
  return { ...settings, isDefault: false };
}

export async function saveBookingSettings(user: AuthUser, input: BookingSettingsInput) {
  const restaurant = await requireDineInRestaurant(user);
  const collection = await getCollection();
  const now = new Date();

  await collection.updateOne(
    { restaurantId: restaurant._id },
    { $set: { ...input, updatedAt: now }, $setOnInsert: { restaurantId: restaurant._id, createdAt: now } },
    { upsert: true },
  );

  return { ...input, isDefault: false };
}
