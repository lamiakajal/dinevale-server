import type { Filter, WithId } from "mongodb";
import { getDb } from "../db/client";
import type { RestaurantDoc } from "../types/restaurant";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import { logAction } from "./auditService";
import { notify } from "./notificationService";
import { restaurantIsLive } from "./restaurantVisibility";

const PAGE_SIZE = 20;

async function toRow(restaurant: WithId<RestaurantDoc>) {
  const db = await getDb();
  const owner = await db.collection("user").findOne({ _id: restaurant.ownerId });

  return {
    id: restaurant._id.toString(),
    name: restaurant.name,
    slug: restaurant.slug,
    area: restaurant.area,
    city: restaurant.city,
    ownerEmail: (owner?.email as string | undefined) ?? "",
    ownerBlocked: Boolean(owner?.isBlocked),
    approval: restaurant.approval ?? "approved",
    isVerified: restaurant.isVerified,
    createdAt: restaurant.createdAt,
  };
}

export async function listRestaurantsForAdmin(query: { approval?: string; page: number }) {
  const db = await getDb();
  const collection = db.collection<RestaurantDoc>("restaurants");

  const filter: Filter<RestaurantDoc> =
    query.approval === "approved"
      ? { approval: { $nin: ["pending", "rejected"] } }
      : query.approval
        ? { approval: query.approval as "pending" | "rejected" }
        : {};

  const total = await collection.countDocuments(filter);
  const rows = await collection
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((query.page - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .toArray();

  return { items: await Promise.all(rows.map(toRow)), total, page: query.page, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function decideRestaurant(actor: AuthUser, id: string, action: "approve" | "reject" | "verify" | "unverify") {
  const db = await getDb();
  const collection = db.collection<RestaurantDoc>("restaurants");
  const restaurant = await collection.findOne({ _id: toObjectId(id, "restaurant id") });
  if (!restaurant) throw new HttpError(404, "Restaurant not found");

  const owner = await db.collection("user").findOne({ _id: restaurant.ownerId });
  const set: Partial<RestaurantDoc> = { updatedAt: new Date() };

  if (action === "approve" || action === "reject") {
    set.approval = action === "approve" ? "approved" : "rejected";
    set.isActive = restaurantIsLive(set.approval, Boolean(owner?.isBlocked));
  } else {
    set.isVerified = action === "verify";
  }

  await collection.updateOne({ _id: restaurant._id }, { $set: set });
  await logAction(actor, `restaurant.${action}`, "restaurant", id, { name: restaurant.name });

  if (action === "approve" || action === "reject") {
    await notify(restaurant.ownerId, {
      type: "system",
      title: action === "approve" ? "Your restaurant is live" : "Your restaurant was not approved",
      body:
        action === "approve"
          ? "Guests can now find it on DineVale."
          : "Update your restaurant details and it will be reviewed again.",
      link: "/dashboard/vendor/restaurant",
    });
  }

  return toRow({ ...restaurant, ...set });
}
