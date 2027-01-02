import type { Collection, WithId } from "mongodb";
import { getDb } from "../db/client";
import type { RestaurantDoc } from "../types/restaurant";
import type { CreateRestaurantInput, UpdateRestaurantInput } from "../validators/restaurant";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import { slugify } from "../utils/slug";

async function getCollection(): Promise<Collection<RestaurantDoc>> {
  const db = await getDb();
  return db.collection<RestaurantDoc>("restaurants");
}

export function toRestaurantDto(restaurant: WithId<RestaurantDoc>) {
  return {
    id: restaurant._id.toString(),
    ownerId: restaurant.ownerId.toString(),
    name: restaurant.name,
    slug: restaurant.slug,
    description: restaurant.description,
    cuisineIds: restaurant.cuisineIds.map((id) => id.toString()),
    logo: restaurant.logo,
    cover: restaurant.cover,
    area: restaurant.area,
    city: restaurant.city,
    serviceModes: restaurant.serviceModes,
    isActive: restaurant.isActive,
    isVerified: restaurant.isVerified,
    approval: restaurant.approval ?? "approved",
  };
}

async function assertCuisines(cuisineIds: string[]) {
  const unique = [...new Set(cuisineIds)];
  const db = await getDb();
  const found = await db
    .collection("cuisines")
    .countDocuments({ _id: { $in: unique.map((id) => toObjectId(id)) }, isActive: true });

  if (found !== unique.length) {
    throw new HttpError(400, "Choose cuisines from the list");
  }
}

async function uniqueSlug(collection: Collection<RestaurantDoc>, name: string) {
  const base = slugify(name) || "restaurant";
  let slug = base;
  let counter = 2;

  while (await collection.findOne({ slug })) {
    slug = `${base}-${counter}`;
    counter += 1;
  }

  return slug;
}

export async function findRestaurantByOwner(ownerId: string) {
  const collection = await getCollection();
  return collection.findOne({ ownerId: toObjectId(ownerId) });
}

export async function createRestaurant(user: AuthUser, input: CreateRestaurantInput) {
  const collection = await getCollection();
  const ownerId = toObjectId(user.id);

  if (await collection.findOne({ ownerId })) {
    throw new HttpError(409, "You already have a restaurant profile");
  }
  await assertCuisines(input.cuisineIds);

  const now = new Date();
  const doc: RestaurantDoc = {
    ownerId,
    name: input.name,
    slug: await uniqueSlug(collection, input.name),
    description: input.description ?? "",
    cuisineIds: input.cuisineIds.map((id) => toObjectId(id)),
    logo: input.logo ?? null,
    cover: input.cover ?? null,
    area: input.area,
    city: input.city,
    serviceModes: input.serviceModes,
    // nothing is public until an admin has looked at it
    isActive: false,
    approval: "pending",
    isVerified: false,
    createdAt: now,
    updatedAt: now,
  };

  const result = await collection.insertOne(doc);
  return toRestaurantDto({ ...doc, _id: result.insertedId });
}

export async function getMyRestaurant(user: AuthUser) {
  const restaurant = await findRestaurantByOwner(user.id);
  if (!restaurant) throw new HttpError(404, "Create your restaurant profile first");
  return toRestaurantDto(restaurant);
}

export async function updateMyRestaurant(user: AuthUser, changes: UpdateRestaurantInput) {
  if (Object.keys(changes).length === 0) throw new HttpError(400, "Nothing to update");

  const { cuisineIds, ...rest } = changes;
  const set: Partial<RestaurantDoc> = { ...rest, updatedAt: new Date() };

  if (cuisineIds) {
    await assertCuisines(cuisineIds);
    set.cuisineIds = cuisineIds.map((id) => toObjectId(id));
  }

  const collection = await getCollection();
  const updated = await collection.findOneAndUpdate(
    { ownerId: toObjectId(user.id) },
    { $set: set },
    { returnDocument: "after" },
  );

  if (!updated) throw new HttpError(404, "Create your restaurant profile first");

  // editing a rejected profile sends it back to the queue
  if (updated.approval === "rejected") {
    await collection.updateOne({ _id: updated._id }, { $set: { approval: "pending" } });
    updated.approval = "pending";
  }
  return toRestaurantDto(updated);
}
