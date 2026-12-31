import type { Filter } from "mongodb";
import type { MenuItemDoc } from "../types/menu";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import { escapeRegex } from "../utils/regex";
import type { MenuSearchQuery } from "../validators/publicMenu";
import { getDb } from "../db/client";
import { idsForSlugs } from "./catalogLookup";
import { findPublicItems } from "./menuQuery";

export async function searchMenu(query: MenuSearchQuery) {
  const match: Filter<MenuItemDoc> = {};

  if (query.category) match.categoryId = { $in: await idsForSlugs("categories", query.category) };
  if (query.cuisine) match.cuisineId = { $in: await idsForSlugs("cuisines", query.cuisine) };
  if (query.dietary?.length) match.dietaryTags = { $all: query.dietary };
  if (query.location) match.location = { $regex: escapeRegex(query.location), $options: "i" };
  if (query.minRating !== undefined) match.avgRating = { $gte: query.minRating };

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    match.price = {
      ...(query.minPrice !== undefined && { $gte: query.minPrice }),
      ...(query.maxPrice !== undefined && { $lte: query.maxPrice }),
    };
  }

  if (query.restaurant) {
    const db = await getDb();
    const restaurant = await db.collection("restaurants").findOne({ slug: query.restaurant, isActive: true });
    match.restaurantId = { $in: restaurant ? [restaurant._id] : [] };
  }

  const { items, total } = await findPublicItems(match, {
    search: query.search,
    sort: query.sort,
    skip: (query.page - 1) * query.limit,
    limit: query.limit,
  });

  return {
    items,
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getMenuItemDetails(id: string) {
  const objectId = toObjectId(id, "item id");
  const { items } = await findPublicItems({ _id: objectId }, { limit: 1 });

  if (items.length === 0) throw new HttpError(404, "This menu item is not available");

  const item = items[0];
  const related = await findPublicItems(
    { categoryId: toObjectId(item.category.id), _id: { $ne: objectId } },
    { sort: "rating", limit: 4 },
  );

  return { item, related: related.items };
}
