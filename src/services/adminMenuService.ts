import type { Filter } from "mongodb";
import type { MenuItemStatus } from "../constants/statuses";
import { getDb } from "../db/client";
import type { MenuItemDoc } from "../types/menu";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import { escapeRegex } from "../utils/regex";
import type { AuthUser } from "../utils/requestUser";
import { logAction } from "./auditService";
import { notify } from "./notificationService";
import { toMenuItemDto } from "./menuService";

type ListQuery = { status?: MenuItemStatus; search?: string; page: number; limit: number };

export async function listMenuItemsForAdmin(query: ListQuery) {
  const db = await getDb();
  const collection = db.collection<MenuItemDoc>("menuItems");

  const filter: Filter<MenuItemDoc> = {};
  if (query.status) filter.status = query.status;
  if (query.search) filter.itemName = { $regex: escapeRegex(query.search), $options: "i" };

  const total = await collection.countDocuments(filter);
  const items = await collection
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .toArray();

  const restaurantIds = [...new Set(items.map((item) => item.restaurantId.toString()))].map((id) => toObjectId(id));
  const restaurants = await db.collection("restaurants").find({ _id: { $in: restaurantIds } }).toArray();
  const names = new Map(restaurants.map((restaurant) => [restaurant._id.toString(), restaurant.name as string]));

  return {
    items: items.map((item) => ({
      ...toMenuItemDto(item),
      restaurantName: names.get(item.restaurantId.toString()) ?? "Unknown restaurant",
    })),
    total,
    page: query.page,
    limit: query.limit,
  };
}

export async function setMenuItemStatus(actor: AuthUser, id: string, status: MenuItemStatus) {
  const db = await getDb();
  const updated = await db
    .collection<MenuItemDoc>("menuItems")
    .findOneAndUpdate({ _id: toObjectId(id) }, { $set: { status, updatedAt: new Date() } }, { returnDocument: "after" });

  if (!updated) throw new HttpError(404, "Menu item not found");
  await logAction(actor, `menu.${status}`, "menuItem", id, { itemName: updated.itemName });

  const messages: Partial<Record<MenuItemStatus, string>> = {
    approved: `${updated.itemName} was approved and is now on the public menu.`,
    rejected: `${updated.itemName} was not approved. Edit it and send it again.`,
    inactive: `${updated.itemName} was taken off the public menu.`,
  };
  const message = messages[status];
  if (message) {
    await notify(updated.vendorId, { type: "menu", title: `Dish ${status}`, body: message, link: "/dashboard/vendor/menu" });
  }

  return toMenuItemDto(updated);
}

export async function deleteMenuItemAsAdmin(actor: AuthUser, id: string) {
  const db = await getDb();
  const item = await db.collection("menuItems").findOneAndDelete({ _id: toObjectId(id) });

  if (!item) throw new HttpError(404, "Menu item not found");
  await logAction(actor, "menu.deleted", "menuItem", id, { itemName: item.itemName });
}
