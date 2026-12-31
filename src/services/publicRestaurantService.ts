import type { Filter, WithId } from "mongodb";
import { getDb } from "../db/client";
import type { RestaurantDoc } from "../types/restaurant";
import { HttpError } from "../utils/httpError";
import { escapeRegex } from "../utils/regex";
import type { RestaurantSearchQuery } from "../validators/publicRestaurant";
import { idsForSlugs } from "./catalogLookup";
import { findPublicItems } from "./menuQuery";

export async function withCuisines(restaurants: WithId<RestaurantDoc>[]) {
  const db = await getDb();
  const cuisines = await db
    .collection("cuisines")
    .find({ _id: { $in: restaurants.flatMap((restaurant) => restaurant.cuisineIds) } })
    .toArray();
  const byId = new Map(cuisines.map((cuisine) => [cuisine._id.toString(), { name: cuisine.name, slug: cuisine.slug }]));

  return restaurants.map((restaurant) => ({
    id: restaurant._id.toString(),
    name: restaurant.name,
    slug: restaurant.slug,
    description: restaurant.description,
    logo: restaurant.logo,
    cover: restaurant.cover,
    area: restaurant.area,
    city: restaurant.city,
    serviceModes: restaurant.serviceModes,
    isVerified: restaurant.isVerified,
    isPremium: Boolean(restaurant.premiumUntil && restaurant.premiumUntil > new Date()),
    rating: restaurant.avgRating ?? 0,
    reviewCount: restaurant.reviewCount ?? 0,
    cuisines: restaurant.cuisineIds
      .map((id) => byId.get(id.toString()))
      .filter((cuisine): cuisine is { name: string; slug: string } => Boolean(cuisine)),
  }));
}

export async function listRestaurants(query: RestaurantSearchQuery) {
  const db = await getDb();
  const collection = db.collection<RestaurantDoc>("restaurants");

  const filter: Filter<RestaurantDoc> = { isActive: true };
  const and: Filter<RestaurantDoc>[] = [];

  if (query.cuisine) filter.cuisineIds = { $in: await idsForSlugs("cuisines", query.cuisine) };
  if (query.mode) filter.serviceModes = query.mode;
  if (query.search) and.push({ name: { $regex: escapeRegex(query.search), $options: "i" } });
  if (query.location) {
    const rx = { $regex: escapeRegex(query.location), $options: "i" };
    and.push({ $or: [{ area: rx }, { city: rx }] });
  }
  if (and.length) filter.$and = and;

  const total = await collection.countDocuments(filter);
  const restaurants = await collection
    .find(filter)
    .sort(query.sort === "newest" ? { createdAt: -1 } : query.sort === "name" ? { name: 1 } : { premiumUntil: -1, name: 1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .toArray();

  return {
    items: await withCuisines(restaurants),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getRestaurantBySlug(slug: string) {
  const db = await getDb();
  const restaurant = await db.collection<RestaurantDoc>("restaurants").findOne({ slug, isActive: true });

  if (!restaurant) throw new HttpError(404, "Restaurant not found");

  const [info] = await withCuisines([restaurant]);
  const menu = await findPublicItems({ restaurantId: restaurant._id }, { sort: "newest", limit: 100 });

  return { restaurant: info, menu: menu.items };
}
