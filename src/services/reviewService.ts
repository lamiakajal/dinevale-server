import { ObjectId, type WithId } from "mongodb";
import { getDb } from "../db/client";
import type { ReviewDoc, ReviewTarget } from "../types/review";
import type { OrderDoc } from "../types/order";
import type { RestaurantDoc } from "../types/restaurant";
import { HttpError } from "../utils/httpError";
import { assertOwner, toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import type { CreateReviewsInput, ReviewListQuery } from "../validators/review";
import { logAction } from "./auditService";
import { notify } from "./notificationService";

async function reviewsCollection() {
  const db = await getDb();
  return db.collection<ReviewDoc>("reviews");
}

// "Aisha Rahman" is shown as "Aisha R.", so a review never carries a full name
function displayName(name: string | undefined) {
  const parts = (name ?? "Guest").trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
}

// the average and the count on dishes and restaurants always come from the reviews themselves
async function recalculate(targetType: ReviewTarget, targetId: ObjectId) {
  const db = await getDb();
  const reviews = await reviewsCollection();

  const [row] = await reviews
    .aggregate<{ avg: number; count: number }>([
      { $match: { targetType, targetId } },
      { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ])
    .toArray();

  await db
    .collection(targetType === "item" ? "menuItems" : "restaurants")
    .updateOne({ _id: targetId }, { $set: { avgRating: row ? Math.round(row.avg * 100) / 100 : 0, reviewCount: row?.count ?? 0 } });
}

export function toReviewDto(review: WithId<ReviewDoc>, authorName: string) {
  return {
    id: review._id.toString(),
    targetType: review.targetType,
    targetId: review.targetId.toString(),
    rating: review.rating,
    comment: review.comment,
    authorName,
    createdAt: review.createdAt,
  };
}

async function authorNames(ids: ObjectId[]) {
  const db = await getDb();
  const users = await db.collection("user").find({ _id: { $in: ids } }).toArray();
  return new Map(users.map((user) => [user._id.toString(), displayName(user.name as string)]));
}

export async function createReviews(user: AuthUser, input: CreateReviewsInput) {
  const db = await getDb();
  const order = await db.collection<OrderDoc>("orders").findOne({ _id: toObjectId(input.orderId, "order id") });

  if (!order) throw new HttpError(404, "Order not found");
  assertOwner(order.customerId, user);
  if (order.status !== "delivered") throw new HttpError(409, "You can review an order once it has been delivered");

  const itemIds = new Set(order.items.map((line) => line.itemId.toString()));
  const seen = new Set<string>();

  for (const review of input.reviews) {
    const key = `${review.targetType}:${review.targetId}`;
    if (seen.has(key)) throw new HttpError(400, "A dish or restaurant was rated twice");
    seen.add(key);

    const valid =
      review.targetType === "item" ? itemIds.has(review.targetId) : review.targetId === order.restaurantId.toString();
    if (!valid) throw new HttpError(400, "You can only review what was in this order");
  }

  const reviews = await reviewsCollection();
  const now = new Date();
  const docs: ReviewDoc[] = input.reviews.map((review) => ({
    orderId: order._id,
    customerId: order.customerId,
    restaurantId: order.restaurantId,
    vendorId: order.vendorId,
    targetType: review.targetType,
    targetId: toObjectId(review.targetId),
    rating: review.rating,
    comment: review.comment ?? "",
    createdAt: now,
  }));

  // the unique index on order and target means a second try cannot rate the same thing again
  try {
    await reviews.insertMany(docs);
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, "You have already reviewed part of this order");
    throw error;
  }

  await Promise.all(docs.map((doc) => recalculate(doc.targetType, doc.targetId)));

  await notify(order.vendorId, {
    type: "review",
    title: "New review",
    body: `A guest rated ${docs.length === 1 ? "one thing" : `${docs.length} things`} from an order.`,
    link: "/dashboard/vendor/reviews",
  });

  return { saved: docs.length };
}

export async function getOrderReviews(user: AuthUser, orderId: string) {
  const db = await getDb();
  const order = await db.collection<OrderDoc>("orders").findOne({ _id: toObjectId(orderId, "order id") });

  if (!order) throw new HttpError(404, "Order not found");
  assertOwner(order.customerId, user);

  const reviews = await reviewsCollection();
  const rows = await reviews.find({ orderId: order._id }).toArray();

  return rows.map((row) => ({ targetType: row.targetType, targetId: row.targetId.toString(), rating: row.rating, comment: row.comment }));
}

async function listFor(targetType: ReviewTarget, targetId: ObjectId, query: ReviewListQuery) {
  const reviews = await reviewsCollection();
  const filter = { targetType, targetId };

  const total = await reviews.countDocuments(filter);
  const rows = await reviews
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .toArray();

  const distribution = await reviews
    .aggregate<{ _id: number; count: number }>([{ $match: filter }, { $group: { _id: "$rating", count: { $sum: 1 } } }])
    .toArray();
  const counts = Object.fromEntries([1, 2, 3, 4, 5].map((star) => [star, distribution.find((row) => row._id === star)?.count ?? 0]));
  const average = total > 0 ? Math.round((distribution.reduce((sum, row) => sum + row._id * row.count, 0) / total) * 100) / 100 : 0;

  const names = await authorNames(rows.map((row) => row.customerId));

  return {
    items: rows.map((row) => toReviewDto(row, names.get(row.customerId.toString()) ?? "Guest")),
    total,
    average,
    distribution: counts,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function listItemReviews(itemId: string, query: ReviewListQuery) {
  return listFor("item", toObjectId(itemId, "item id"), query);
}

export async function listRestaurantReviews(slug: string, query: ReviewListQuery) {
  const db = await getDb();
  const restaurant = await db.collection<RestaurantDoc>("restaurants").findOne({ slug, isActive: true });

  if (!restaurant) throw new HttpError(404, "Restaurant not found");
  return listFor("restaurant", restaurant._id, query);
}

export async function listVendorReviews(user: AuthUser, query: ReviewListQuery) {
  const db = await getDb();
  const reviews = await reviewsCollection();
  const filter = { vendorId: toObjectId(user.id) };

  const total = await reviews.countDocuments(filter);
  const rows = await reviews
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .toArray();

  const names = await authorNames(rows.map((row) => row.customerId));
  const items = await db
    .collection("menuItems")
    .find({ _id: { $in: rows.filter((row) => row.targetType === "item").map((row) => row.targetId) } })
    .toArray();
  const itemNames = new Map(items.map((item) => [item._id.toString(), item.itemName as string]));

  return {
    items: rows.map((row) => ({
      ...toReviewDto(row, names.get(row.customerId.toString()) ?? "Guest"),
      targetName: row.targetType === "item" ? (itemNames.get(row.targetId.toString()) ?? "Dish") : "Restaurant",
    })),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function deleteReviewAsAdmin(actor: AuthUser, id: string) {
  const reviews = await reviewsCollection();
  const review = await reviews.findOneAndDelete({ _id: toObjectId(id, "review id") });

  if (!review) throw new HttpError(404, "Review not found");

  await recalculate(review.targetType, review.targetId);
  await logAction(actor, "review.deleted", "review", id, { rating: review.rating });
}
