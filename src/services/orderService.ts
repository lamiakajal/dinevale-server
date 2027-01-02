import type { Collection, Filter, WithId } from "mongodb";
import {
  ACTIVE_ORDER_STATUSES,
  DUPLICATE_WINDOW_MINUTES,
  MAX_DAYS_AHEAD,
  MIN_LEAD_MINUTES,
} from "../constants/orders";
import { getDb } from "../db/client";
import type { OrderDoc } from "../types/order";
import type { RestaurantDoc } from "../types/restaurant";
import { HttpError } from "../utils/httpError";
import { assertOwner, toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import type { CreateOrderInput, OrderListQuery } from "../validators/order";
import { notify } from "./notificationService";
import { POINTS_PER_REWARD, REWARD_VALUE } from "./loyaltyRules";
import { refundPoints, spendReward } from "./loyaltyService";
import { cardPaymentsReady, refundOrder } from "./orderPaymentService";
import { priceOrder, roundMoney } from "./orderPricing";

async function getOrders(): Promise<Collection<OrderDoc>> {
  const db = await getDb();
  return db.collection<OrderDoc>("orders");
}

export function toOrderDto(order: WithId<OrderDoc>) {
  return {
    id: order._id.toString(),
    restaurantId: order.restaurantId.toString(),
    items: order.items.map((line) => ({ ...line, itemId: line.itemId.toString() })),
    mode: order.mode,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    discount: order.discount,
    total: order.total,
    scheduledFor: order.scheduledFor,
    deliveryAddress: order.deliveryAddress,
    phone: order.phone,
    paymentMethod: order.paymentMethod ?? "cash",
    paymentStatus: order.paymentStatus ?? "unpaid",
    tableName: order.tableName ?? null,
    note: order.note,
    status: order.status,
    statusHistory: order.statusHistory,
    createdAt: order.createdAt,
  };
}

export async function restaurantSummaries(ids: OrderDoc["restaurantId"][]) {
  const db = await getDb();
  const restaurants = await db.collection<RestaurantDoc>("restaurants").find({ _id: { $in: ids } }).toArray();
  return new Map(
    restaurants.map((restaurant) => [
      restaurant._id.toString(),
      { name: restaurant.name, slug: restaurant.slug, area: restaurant.area, city: restaurant.city },
    ]),
  );
}

export async function createOrder(user: AuthUser, input: CreateOrderInput) {
  const now = Date.now();
  // someone sitting at a table wants it now
  const atTable = input.mode === "dine-in";
  const scheduled = atTable ? new Date(now) : new Date(input.scheduledFor);

  if (!atTable && scheduled.getTime() < now + MIN_LEAD_MINUTES * 60_000) {
    throw new HttpError(400, `Choose a time at least ${MIN_LEAD_MINUTES} minutes from now`);
  }
  if (scheduled.getTime() > now + MAX_DAYS_AHEAD * 24 * 60 * 60_000) {
    throw new HttpError(400, `Orders can be placed up to ${MAX_DAYS_AHEAD} days ahead`);
  }

  if (input.paymentMethod === "card" && !cardPaymentsReady()) {
    throw new HttpError(503, "Card payment is not set up yet");
  }

  const priced = await priceOrder(input);
  const customerId = toObjectId(user.id);

  if (priced.restaurant.ownerId.equals(customerId)) {
    throw new HttpError(403, "You cannot order from your own restaurant");
  }

  const orders = await getOrders();
  const windowMs = DUPLICATE_WINDOW_MINUTES * 60_000;
  const duplicate = await orders.findOne({
    customerId,
    restaurantId: priced.restaurant._id,
    // a second round is fine once the kitchen has taken the first
    status: atTable ? "pending" : { $in: ACTIVE_ORDER_STATUSES },
    scheduledFor: { $gte: new Date(scheduled.getTime() - windowMs), $lte: new Date(scheduled.getTime() + windowMs) },
  });
  if (duplicate) {
    throw new HttpError(409, "You already have an active order from this restaurant around that time");
  }

  if (input.useReward) await spendReward(user.id);
  const discount = input.useReward ? Math.min(REWARD_VALUE, priced.subtotal) : 0;

  const createdAt = new Date();
  const doc: OrderDoc = {
    customerId,
    restaurantId: priced.restaurant._id,
    vendorId: priced.restaurant.ownerId,
    items: priced.lines,
    mode: input.mode,
    subtotal: priced.subtotal,
    deliveryFee: priced.deliveryFee,
    paymentMethod: input.paymentMethod,
    paymentStatus: "unpaid",
    discount,
    total: roundMoney(priced.total - discount),
    pointsUsed: input.useReward ? POINTS_PER_REWARD : 0,
    scheduledFor: scheduled,
    deliveryAddress: input.mode === "delivery" ? (input.address ?? null) : null,
    phone: input.phone,
    tableName: atTable ? (input.tableName ?? null) : null,
    note: input.note ?? "",
    status: "pending",
    statusHistory: [{ status: "pending", at: createdAt, by: "customer" }],
    createdAt,
    updatedAt: createdAt,
  };

  const result = await orders.insertOne(doc).catch(async (error) => {
    if (doc.pointsUsed) await refundPoints(user.id, doc.pointsUsed);
    throw error;
  });
  const order = toOrderDto({ ...doc, _id: result.insertedId });

  await notify(doc.vendorId, {
    type: "order",
    title: "New order",
    body: `You have a new ${doc.mode} order of ${doc.total.toFixed(2)} waiting to be accepted.`,
    link: `/dashboard/vendor/orders/${order.id}`,
  });

  return order;
}

export async function listMyOrders(user: AuthUser, query: OrderListQuery) {
  const orders = await getOrders();
  const filter: Filter<OrderDoc> = { customerId: toObjectId(user.id) };
  if (query.status) filter.status = query.status;

  const total = await orders.countDocuments(filter);
  const rows = await orders
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .toArray();

  const restaurants = await restaurantSummaries(rows.map((order) => order.restaurantId));

  return {
    items: rows.map((order) => ({ ...toOrderDto(order), restaurant: restaurants.get(order.restaurantId.toString()) ?? null })),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

async function findMyOrder(user: AuthUser, id: string) {
  const orders = await getOrders();
  const order = await orders.findOne({ _id: toObjectId(id, "order id") });

  if (!order) throw new HttpError(404, "Order not found");
  assertOwner(order.customerId, user);

  return order;
}

export async function getMyOrder(user: AuthUser, id: string) {
  const order = await findMyOrder(user, id);
  const restaurants = await restaurantSummaries([order.restaurantId]);

  return { ...toOrderDto(order), restaurant: restaurants.get(order.restaurantId.toString()) ?? null };
}

export async function cancelMyOrder(user: AuthUser, id: string) {
  const order = await findMyOrder(user, id);
  const orders = await getOrders();
  const now = new Date();

  // the status is part of the filter, so an order that was just accepted cannot be cancelled
  const updated = await orders.findOneAndUpdate(
    { _id: order._id, status: "pending" },
    { $set: { status: "cancelled", updatedAt: now }, $push: { statusHistory: { status: "cancelled", at: now, by: "customer" } } },
    { returnDocument: "after" },
  );

  if (!updated) throw new HttpError(409, "Only pending orders can be cancelled");
  if (updated.pointsUsed) await refundPoints(user.id, updated.pointsUsed);
  await refundOrder(updated);

  await notify(updated.vendorId, {
    type: "order",
    title: "An order was cancelled",
    body: "A customer cancelled an order that was still waiting for you.",
    link: `/dashboard/vendor/orders/${updated._id.toString()}`,
  });

  return toOrderDto(updated);
}
