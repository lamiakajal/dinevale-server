import type { ObjectId } from "mongodb";
import { getDb } from "../db/client";
import type { FavoriteDoc, FavoriteTarget } from "../types/favorite";
import type { RestaurantDoc } from "../types/restaurant";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import type { AddFavoriteInput, FavoriteListQuery } from "../validators/favorite";
import { findPublicItems } from "./menuQuery";
import { withCuisines } from "./publicRestaurantService";

const MAX_FAVORITES = 200;

async function favoritesCollection() {
  const db = await getDb();
  return db.collection<FavoriteDoc>("favorites");
}

// only the ids, so every heart on a page can be drawn from one request
export async function getFavoriteIds(user: AuthUser) {
  const favorites = await favoritesCollection();
  const rows = await favorites.find({ userId: toObjectId(user.id) }).toArray();

  return {
    items: rows.filter((row) => row.targetType === "item").map((row) => row.targetId.toString()),
    restaurants: rows.filter((row) => row.targetType === "restaurant").map((row) => row.targetId.toString()),
  };
}

export async function addFavorite(user: AuthUser, input: AddFavoriteInput) {
  const targetId = toObjectId(input.targetId);

  // only things the public can see can be saved
  if (input.targetType === "item") {
    const { items } = await findPublicItems({ _id: targetId }, { limit: 1 });
    if (items.length === 0) throw new HttpError(404, "This dish is not available");
  } else {
    const db = await getDb();
    const restaurant = await db.collection<RestaurantDoc>("restaurants").findOne({ _id: targetId, isActive: true });
    if (!restaurant) throw new HttpError(404, "Restaurant not found");
  }

  const favorites = await favoritesCollection();
  const userId = toObjectId(user.id);
  const exists = await favorites.findOne({ userId, targetType: input.targetType, targetId });

  if (!exists && (await favorites.countDocuments({ userId })) >= MAX_FAVORITES) {
    throw new HttpError(409, `Your favourites are full, remove some before adding more (limit ${MAX_FAVORITES})`);
  }

  // saving it twice is fine, the second call changes nothing
  await favorites.updateOne(
    { userId, targetType: input.targetType, targetId },
    { $setOnInsert: { createdAt: new Date() } },
    { upsert: true },
  );
}

export async function removeFavorite(user: AuthUser, targetType: FavoriteTarget, id: string) {
  const favorites = await favoritesCollection();
  await favorites.deleteOne({ userId: toObjectId(user.id), targetType, targetId: toObjectId(id) });
}

async function savedIds(user: AuthUser, targetType: FavoriteTarget) {
  const favorites = await favoritesCollection();
  const rows = await favorites.find({ userId: toObjectId(user.id), targetType }).sort({ createdAt: -1 }).limit(MAX_FAVORITES).toArray();
  return rows.map((row) => row.targetId);
}

// newest saved first, and a dish that is no longer public is simply left out
function byOrder<T>(ids: ObjectId[], get: (entry: T) => string) {
  const order = new Map(ids.map((id, index) => [id.toString(), index]));
  return (a: T, b: T) => (order.get(get(a)) ?? 0) - (order.get(get(b)) ?? 0);
}

function pageOf<T>(entries: T[], query: FavoriteListQuery) {
  const start = (query.page - 1) * query.limit;
  return {
    items: entries.slice(start, start + query.limit),
    total: entries.length,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(entries.length / query.limit)),
  };
}

export async function listFavoriteItems(user: AuthUser, query: FavoriteListQuery) {
  const ids = await savedIds(user, "item");
  if (ids.length === 0) return pageOf([], query);

  const { items } = await findPublicItems({ _id: { $in: ids } }, { limit: MAX_FAVORITES });
  return pageOf(items.sort(byOrder(ids, (item: (typeof items)[number]) => item.id)), query);
}

export async function listFavoriteRestaurants(user: AuthUser, query: FavoriteListQuery) {
  const ids = await savedIds(user, "restaurant");
  if (ids.length === 0) return pageOf([], query);

  const db = await getDb();
  const restaurants = await db.collection<RestaurantDoc>("restaurants").find({ _id: { $in: ids }, isActive: true }).toArray();
  const dtos = await withCuisines(restaurants);

  return pageOf(dtos.sort(byOrder(ids, (restaurant) => restaurant.id)), query);
}
