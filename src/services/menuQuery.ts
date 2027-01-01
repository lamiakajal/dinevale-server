import type { Document, Filter } from "mongodb";
import { getDb } from "../db/client";
import type { MenuItemDoc } from "../types/menu";
import { escapeRegex } from "../utils/regex";

export const SORTS: Record<string, Document> = {
  newest: { createdAt: -1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  rating: { avgRating: -1, reviewCount: -1, _id: 1 },
  // the dishes ordered most in the last ninety days
  popular: { orderCount: -1, avgRating: -1, _id: 1 },
  // dishes of restaurants with an active Premium plan come first, then the best rated
  featured: { featuredRank: -1, avgRating: -1, reviewCount: -1, _id: 1 },
};

type FindOptions = {
  search?: string;
  sort?: string;
  skip?: number;
  limit: number;
};

function popularityStages(now = new Date()): Document[] {
  const since = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

  return [
    {
      $lookup: {
        from: "orders",
        localField: "_id",
        foreignField: "items.itemId",
        let: { dishId: "$_id" },
        pipeline: [
          { $match: { createdAt: { $gte: since }, status: { $nin: ["cancelled", "rejected"] } } },
          { $unwind: "$items" },
          { $match: { $expr: { $eq: ["$items.itemId", "$$dishId"] } } },
          { $group: { _id: null, quantity: { $sum: "$items.quantity" } } },
        ],
        as: "popularity",
      },
    },
    { $addFields: { orderCount: { $ifNull: [{ $first: "$popularity.quantity" }, 0] } } },
  ];
}

// only approved, available items from active restaurants ever reach the public
export async function findPublicItems(match: Filter<MenuItemDoc>, options: FindOptions) {
  const db = await getDb();

  const searchStage: Document[] = options.search
    ? [
        {
          $match: {
            $or: [
              { itemName: { $regex: escapeRegex(options.search), $options: "i" } },
              { description: { $regex: escapeRegex(options.search), $options: "i" } },
              { "restaurant.name": { $regex: escapeRegex(options.search), $options: "i" } },
            ],
          },
        },
      ]
    : [];

  const pipeline: Document[] = [
    { $match: { ...match, status: "approved", isAvailable: true } },
    { $lookup: { from: "restaurants", localField: "restaurantId", foreignField: "_id", as: "restaurant" } },
    { $unwind: "$restaurant" },
    { $match: { "restaurant.isActive": true } },
    { $addFields: { featuredRank: { $cond: [{ $gt: ["$restaurant.premiumUntil", "$$NOW"] }, 1, 0] } } },
    ...searchStage,
    // counting orders costs a lookup, so it only runs for this sort
    ...(options.sort === "popular" ? popularityStages() : []),
    {
      $facet: {
        items: [
          { $sort: SORTS[options.sort ?? "newest"] ?? SORTS.newest },
          { $skip: options.skip ?? 0 },
          { $limit: options.limit },
          { $lookup: { from: "categories", localField: "categoryId", foreignField: "_id", as: "category" } },
          { $unwind: "$category" },
          { $lookup: { from: "cuisines", localField: "cuisineId", foreignField: "_id", as: "cuisine" } },
          { $unwind: "$cuisine" },
        ],
        total: [{ $count: "count" }],
      },
    },
  ];

  const [result] = await db.collection("menuItems").aggregate(pipeline).toArray();

  return {
    items: (result?.items ?? []).map(toPublicItem),
    total: (result?.total?.[0]?.count ?? 0) as number,
  };
}

export function toPublicItem(doc: Document) {
  return {
    id: doc._id.toString(),
    itemName: doc.itemName,
    description: doc.description,
    price: doc.price,
    location: doc.location,
    image: doc.images[0] ?? null,
    images: doc.images,
    variants: doc.variants,
    addOns: doc.addOns,
    dietaryTags: doc.dietaryTags,
    prepTimeMinutes: doc.prepTimeMinutes,
    avgRating: doc.avgRating,
    reviewCount: doc.reviewCount,
    category: { id: doc.category._id.toString(), name: doc.category.name, slug: doc.category.slug },
    cuisine: { id: doc.cuisine._id.toString(), name: doc.cuisine.name, slug: doc.cuisine.slug },
    restaurant: {
      id: doc.restaurant._id.toString(),
      name: doc.restaurant.name,
      slug: doc.restaurant.slug,
      area: doc.restaurant.area,
      city: doc.restaurant.city,
      logo: doc.restaurant.logo,
      isVerified: doc.restaurant.isVerified,
      isPremium: Boolean(doc.restaurant.premiumUntil && doc.restaurant.premiumUntil > new Date()),
    },
  };
}
