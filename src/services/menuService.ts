import type { Collection, ObjectId, WithId } from "mongodb";
import { FREE_ACTIVE_ITEM_LIMIT } from "../constants/menu";
import type { MenuItemStatus } from "../constants/statuses";
import { getDb } from "../db/client";
import type { MenuItemDoc } from "../types/menu";
import type { CreateMenuItemInput, UpdateMenuItemInput } from "../validators/menu";
import { HttpError } from "../utils/httpError";
import { assertOwner, toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import { getVendorPlan } from "./planService";
import { findRestaurantByOwner } from "./restaurantService";

const ACTIVE_STATUSES: MenuItemStatus[] = ["pending", "approved"];

async function getCollection(): Promise<Collection<MenuItemDoc>> {
  const db = await getDb();
  return db.collection<MenuItemDoc>("menuItems");
}

export function toMenuItemDto(item: WithId<MenuItemDoc>) {
  return {
    id: item._id.toString(),
    restaurantId: item.restaurantId.toString(),
    vendorId: item.vendorId.toString(),
    itemName: item.itemName,
    categoryId: item.categoryId.toString(),
    cuisineId: item.cuisineId.toString(),
    description: item.description,
    price: item.price,
    location: item.location,
    images: item.images,
    variants: item.variants,
    addOns: item.addOns,
    dietaryTags: item.dietaryTags,
    prepTimeMinutes: item.prepTimeMinutes,
    status: item.status,
    isAvailable: item.isAvailable,
    avgRating: item.avgRating,
    reviewCount: item.reviewCount,
    createdAt: item.createdAt,
  };
}

async function assertActiveEntry(collectionName: "categories" | "cuisines", id: string, label: string) {
  const db = await getDb();
  const found = await db.collection(collectionName).findOne({ _id: toObjectId(id), isActive: true });
  if (!found) throw new HttpError(400, `Choose a ${label} from the list`);
}

// free vendors can keep a limited number of pending or approved items
async function assertWithinPlan(user: AuthUser, vendorId: ObjectId) {
  if ((await getVendorPlan(user.id)) === "premium") return;

  const collection = await getCollection();
  const count = await collection.countDocuments({ vendorId, status: { $in: ACTIVE_STATUSES } });

  if (count >= FREE_ACTIVE_ITEM_LIMIT) {
    throw new HttpError(403, `The free plan allows ${FREE_ACTIVE_ITEM_LIMIT} active items. Upgrade to Premium to add more.`);
  }
}

async function findOwnedItem(user: AuthUser, id: string) {
  const collection = await getCollection();
  const item = await collection.findOne({ _id: toObjectId(id) });

  if (!item) throw new HttpError(404, "Menu item not found");
  assertOwner(item.vendorId, user);

  return item;
}

export async function createMenuItem(user: AuthUser, input: CreateMenuItemInput) {
  const restaurant = await findRestaurantByOwner(user.id);
  if (!restaurant) throw new HttpError(400, "Create your restaurant profile first");

  await assertWithinPlan(user, restaurant.ownerId);
  await assertActiveEntry("categories", input.categoryId, "category");
  await assertActiveEntry("cuisines", input.cuisineId, "cuisine");

  const now = new Date();
  const doc: MenuItemDoc = {
    restaurantId: restaurant._id,
    vendorId: restaurant.ownerId,
    itemName: input.itemName,
    categoryId: toObjectId(input.categoryId),
    cuisineId: toObjectId(input.cuisineId),
    description: input.description,
    price: input.price,
    location: input.location ?? `${restaurant.area}, ${restaurant.city}`,
    images: input.images,
    variants: input.variants ?? [],
    addOns: input.addOns ?? [],
    dietaryTags: input.dietaryTags ?? [],
    prepTimeMinutes: input.prepTimeMinutes ?? null,
    status: "pending",
    isAvailable: true,
    avgRating: 0,
    reviewCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  const collection = await getCollection();
  const result = await collection.insertOne(doc);
  return toMenuItemDto({ ...doc, _id: result.insertedId });
}

export async function listMyMenuItems(user: AuthUser) {
  const collection = await getCollection();
  const items = await collection.find({ vendorId: toObjectId(user.id) }).sort({ createdAt: -1 }).toArray();
  return items.map(toMenuItemDto);
}

export async function getMyMenuItem(user: AuthUser, id: string) {
  return toMenuItemDto(await findOwnedItem(user, id));
}

export async function updateMyMenuItem(user: AuthUser, id: string, changes: UpdateMenuItemInput) {
  if (Object.keys(changes).length === 0) throw new HttpError(400, "Nothing to update");

  const item = await findOwnedItem(user, id);
  const { isAvailable, categoryId, cuisineId, ...content } = changes;
  const set: Partial<MenuItemDoc> = { updatedAt: new Date() };

  if (isAvailable !== undefined) set.isAvailable = isAvailable;

  if (categoryId) {
    await assertActiveEntry("categories", categoryId, "category");
    set.categoryId = toObjectId(categoryId);
  }
  if (cuisineId) {
    await assertActiveEntry("cuisines", cuisineId, "cuisine");
    set.cuisineId = toObjectId(cuisineId);
  }
  Object.assign(set, content);

  // a change to what customers see goes back to the admin for another review
  const contentChanged = Object.keys(content).length > 0 || Boolean(categoryId) || Boolean(cuisineId);
  if (contentChanged && item.status !== "pending") {
    if (item.status !== "approved") await assertWithinPlan(user, item.vendorId);
    set.status = "pending";
  }

  const collection = await getCollection();
  const updated = await collection.findOneAndUpdate({ _id: item._id }, { $set: set }, { returnDocument: "after" });

  if (!updated) throw new HttpError(404, "Menu item not found");
  return toMenuItemDto(updated);
}

export async function deleteMyMenuItem(user: AuthUser, id: string) {
  const item = await findOwnedItem(user, id);
  const collection = await getCollection();
  await collection.deleteOne({ _id: item._id });
}
