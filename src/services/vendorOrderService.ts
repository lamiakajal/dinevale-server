import type { Filter } from "mongodb";
import { refundOrder } from "./orderPaymentService";
import { refundPoints } from "./loyaltyService";
import { allowedNextStatuses } from "../constants/orders";
import type { OrderStatus } from "../constants/statuses";
import { getDb } from "../db/client";
import type { OrderDoc } from "../types/order";
import { HttpError } from "../utils/httpError";
import { assertOwner, toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import type { OrderListQuery } from "../validators/order";
import { notify } from "./notificationService";
import { toOrderDto } from "./orderService";

async function getOrders() {
  const db = await getDb();
  return db.collection<OrderDoc>("orders");
}

async function customerNames(ids: OrderDoc["customerId"][]) {
  const db = await getDb();
  const users = await db.collection("user").find({ _id: { $in: ids } }).toArray();
  return new Map(users.map((user) => [user._id.toString(), user.name as string]));
}

export async function listVendorOrders(user: AuthUser, query: OrderListQuery) {
  const orders = await getOrders();
  const filter: Filter<OrderDoc> = { vendorId: toObjectId(user.id) };
  if (query.status) filter.status = query.status;

  const total = await orders.countDocuments(filter);
  const rows = await orders
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .toArray();

  const names = await customerNames(rows.map((order) => order.customerId));

  return {
    items: rows.map((order) => ({ ...toOrderDto(order), customerName: names.get(order.customerId.toString()) ?? "Customer" })),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

async function findVendorOrder(user: AuthUser, id: string) {
  const orders = await getOrders();
  const order = await orders.findOne({ _id: toObjectId(id, "order id") });

  if (!order) throw new HttpError(404, "Order not found");
  assertOwner(order.vendorId, user);

  return order;
}

export async function getVendorOrder(user: AuthUser, id: string) {
  const order = await findVendorOrder(user, id);
  const names = await customerNames([order.customerId]);

  return { ...toOrderDto(order), customerName: names.get(order.customerId.toString()) ?? "Customer" };
}

export async function updateOrderStatus(user: AuthUser, id: string, next: OrderStatus) {
  const order = await findVendorOrder(user, id);

  if (!allowedNextStatuses(order.status, order.mode).includes(next)) {
    throw new HttpError(409, `An order that is ${order.status.replace(/_/g, " ")} cannot move to ${next.replace(/_/g, " ")}`);
  }

  if (order.paymentMethod === "card" && order.paymentStatus !== "paid" && next !== "rejected") {
    throw new HttpError(409, "Wait for the card payment before you accept this order");
  }

  const orders = await getOrders();
  const now = new Date();

  // filtering on the current status means two quick clicks cannot apply the same step twice
  const updated = await orders.findOneAndUpdate(
    { _id: order._id, status: order.status },
    { $set: { status: next, updatedAt: now }, $push: { statusHistory: { status: next, at: now, by: "vendor" } } },
    { returnDocument: "after" },
  );

  if (!updated) throw new HttpError(409, "This order was just updated, refresh and try again");
  if (next === "rejected" && updated.pointsUsed) await refundPoints(updated.customerId.toString(), updated.pointsUsed);
  if (next === "rejected") await refundOrder(updated);

  const messages: Partial<Record<OrderStatus, string>> = {
    accepted: "The restaurant accepted your order.",
    rejected: "The restaurant could not take your order.",
    preparing: "Your food is being prepared.",
    out_for_delivery: "Your order is on its way.",
    delivered: "Your order is complete. Enjoy, and tell others how it was.",
  };
  const message = messages[next];
  if (message) {
    await notify(updated.customerId, {
      type: "order",
      title: `Order update: ${next.replace(/_/g, " ")}`,
      body: message,
      link: `/orders/${updated._id.toString()}`,
    });
  }

  return toOrderDto(updated);
}
