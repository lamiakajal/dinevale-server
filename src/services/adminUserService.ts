import type { Document, Filter } from "mongodb";
import { restaurantIsLive } from "./restaurantVisibility";
import { getDb } from "../db/client";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import { escapeRegex } from "../utils/regex";
import type { AuthUser } from "../utils/requestUser";
import { logAction } from "./auditService";

type UserQuery = { search?: string; role?: string; blocked?: "true" | "false"; page: number; limit: number };

function toUserDto(user: Document) {
  return {
    id: user._id.toString(),
    name: user.name as string,
    email: user.email as string,
    image: (user.image as string | null) ?? null,
    role: (user.role as string) ?? "customer",
    isBlocked: Boolean(user.isBlocked),
    businessName: (user.businessName as string | undefined) ?? null,
    isDemo: Boolean(user.isDemo),
    createdAt: user.createdAt as Date,
  };
}

export async function listUsers(query: UserQuery) {
  const db = await getDb();
  const users = db.collection("user");

  const filter: Filter<Document> = {};
  if (query.role) filter.role = query.role;
  if (query.blocked) filter.isBlocked = query.blocked === "true";
  if (query.search) {
    const rx = { $regex: escapeRegex(query.search), $options: "i" };
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const total = await users.countDocuments(filter);
  const rows = await users
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .toArray();

  return {
    items: rows.map(toUserDto),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getUserDetails(id: string) {
  const db = await getDb();
  const user = await db.collection("user").findOne({ _id: toObjectId(id, "user id") });
  if (!user) throw new HttpError(404, "User not found");

  const [ordersPlaced, ordersReceived, restaurant, menuItems] = await Promise.all([
    db.collection("orders").countDocuments({ customerId: user._id }),
    db.collection("orders").countDocuments({ vendorId: user._id }),
    db.collection("restaurants").findOne({ ownerId: user._id }),
    db.collection("menuItems").countDocuments({ vendorId: user._id }),
  ]);

  return {
    user: toUserDto(user),
    ordersPlaced,
    ordersReceived,
    menuItems,
    restaurant: restaurant ? { name: restaurant.name as string, slug: restaurant.slug as string } : null,
  };
}

export async function setUserBlocked(actor: AuthUser, id: string, blocked: boolean) {
  const target = toObjectId(id, "user id");

  if (target.toString() === actor.id) throw new HttpError(403, "You cannot block your own account");

  const db = await getDb();
  const users = db.collection("user");
  const user = await users.findOne({ _id: target });

  if (!user) throw new HttpError(404, "User not found");
  if (user.role === "admin") throw new HttpError(403, "Admin accounts cannot be blocked");

  await users.updateOne({ _id: target }, { $set: { isBlocked: blocked, updatedAt: new Date() } });

  // a blocked owner's restaurant leaves the site, and comes back only if it had been approved
  const restaurants = db.collection("restaurants");
  const owned = await restaurants.findOne({ ownerId: target });
  if (owned) {
    await restaurants.updateOne({ _id: owned._id }, { $set: { isActive: restaurantIsLive(owned.approval, blocked) } });
  }

  if (blocked) {
    // signs the person out everywhere right away
    await db.collection("session").deleteMany({ $or: [{ userId: target }, { userId: target.toString() }] });
  }

  await logAction(actor, blocked ? "user.blocked" : "user.unblocked", "user", id, { email: user.email });
  return toUserDto({ ...user, isBlocked: blocked });
}
