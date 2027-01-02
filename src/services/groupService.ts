import type { ObjectId, WithId } from "mongodb";
import { getDb } from "../db/client";
import type { RestaurantDoc } from "../types/restaurant";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import type { CreateOrderInput } from "../validators/order";
import { newGroupCode } from "./groupCode";
import { priceDishes, roundMoney } from "./orderPricing";

const LIFETIME_MS = 24 * 60 * 60_000;
const MAX_PEOPLE = 12;

type GroupDoc = {
  code: string;
  restaurantId: ObjectId;
  hostId: ObjectId;
  status: "open" | "closed";
  // keyed by user id, so each person only ever replaces their own dishes
  members: Record<string, { name: string; items: CreateOrderInput["items"] }>;
  createdAt: Date;
};

async function groups() {
  const db = await getDb();
  return db.collection<GroupDoc>("groupCarts");
}

async function findGroup(code: string) {
  const group = await (await groups()).findOne({ code });
  if (!group || Date.now() - group.createdAt.getTime() > LIFETIME_MS) {
    throw new HttpError(404, "This group order has ended or does not exist");
  }
  return group;
}

async function toDto(group: WithId<GroupDoc>, user: AuthUser) {
  const db = await getDb();
  const restaurant = await db.collection<RestaurantDoc>("restaurants").findOne({ _id: group.restaurantId, isActive: true });
  if (!restaurant) throw new HttpError(404, "Restaurant not found");

  const members = await Promise.all(
    Object.entries(group.members).map(async ([id, member]) => {
      // a dish that was removed since it was picked drops out instead of breaking the page
      const priced = await Promise.all(member.items.map((item) => priceDishes(group.restaurantId, [item]).catch(() => [])));
      const lines = priced.flat().map((line) => ({ ...line, itemId: line.itemId.toString() }));
      return { name: member.name, isMe: id === user.id, lines, total: roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0)) };
    }),
  );

  return {
    code: group.code,
    status: group.status,
    isHost: group.hostId.toString() === user.id,
    restaurant: { id: restaurant._id.toString(), name: restaurant.name, slug: restaurant.slug },
    members,
    total: roundMoney(members.reduce((sum, member) => sum + member.total, 0)),
  };
}

async function userName(user: AuthUser) {
  const db = await getDb();
  const record = await db.collection("user").findOne({ _id: toObjectId(user.id) });
  return (record?.name as string | undefined) ?? "Guest";
}

export async function createGroup(user: AuthUser, restaurantId: string) {
  const db = await getDb();
  const restaurant = await db.collection<RestaurantDoc>("restaurants").findOne({ _id: toObjectId(restaurantId), isActive: true });
  if (!restaurant) throw new HttpError(404, "Restaurant not found");

  const doc: GroupDoc = {
    code: newGroupCode(),
    restaurantId: restaurant._id,
    hostId: toObjectId(user.id),
    status: "open",
    members: { [user.id]: { name: await userName(user), items: [] } },
    createdAt: new Date(),
  };
  await (await groups()).insertOne(doc);
  return { code: doc.code };
}

export async function getGroup(user: AuthUser, code: string) {
  return toDto(await findGroup(code), user);
}

export async function saveMyItems(user: AuthUser, code: string, items: CreateOrderInput["items"]) {
  const group = await findGroup(code);
  if (group.status !== "open") throw new HttpError(409, "The host has closed this group order");
  if (!group.members[user.id] && Object.keys(group.members).length >= MAX_PEOPLE) {
    throw new HttpError(409, "This group is full");
  }

  // prices are checked now so a wrong choice is reported to the person who made it
  await priceDishes(group.restaurantId, items);

  await (await groups()).updateOne(
    { _id: group._id, status: "open" },
    { $set: { [`members.${user.id}`]: { name: await userName(user), items } } },
  );
  return getGroup(user, code);
}

export async function closeGroup(user: AuthUser, code: string) {
  const group = await findGroup(code);
  if (group.hostId.toString() !== user.id) throw new HttpError(403, "Only the host can close the group order");

  await (await groups()).updateOne({ _id: group._id }, { $set: { status: "closed" } });
  return getGroup(user, code);
}
