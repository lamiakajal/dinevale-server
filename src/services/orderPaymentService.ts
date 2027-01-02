import type Stripe from "stripe";
import { env } from "../config/env";
import { getDb } from "../db/client";
import type { OrderDoc } from "../types/order";
import { HttpError } from "../utils/httpError";
import { assertOwner, toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import { getStripe } from "./stripe";

export const cardPaymentsReady = () => Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);

async function orders() {
  const db = await getDb();
  return db.collection<OrderDoc>("orders");
}

// the amount comes from the saved order, never from the browser
export async function startOrderPayment(user: AuthUser, orderId: string) {
  const order = await (await orders()).findOne({ _id: toObjectId(orderId, "order id") });
  if (!order) throw new HttpError(404, "Order not found");
  assertOwner(order.customerId, user);
  if (order.paymentMethod !== "card" || order.paymentStatus === "paid" || order.status !== "pending") {
    throw new HttpError(409, "This order does not need a payment");
  }

  const clientUrl = env.clientOrigins[0];
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    customer_email: user.email,
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: Math.round(order.total * 100), product_data: { name: "DineVale order" } } }],
    metadata: { orderId },
    success_url: `${clientUrl}/orders/${orderId}`,
    cancel_url: `${clientUrl}/orders/${orderId}`,
  });

  if (!session.url) throw new HttpError(502, "The payment page could not be started");
  return { url: session.url };
}

export async function refundOrder(order: OrderDoc & { _id: unknown }) {
  if (order.paymentStatus !== "paid" || !order.paymentIntentId) return;

  const collection = await orders();
  const filter = { _id: order._id as ReturnType<typeof toObjectId> };
  try {
    await getStripe().refunds.create({ payment_intent: order.paymentIntentId });
    await collection.updateOne(filter, { $set: { paymentStatus: "refunded" } });
  } catch (error) {
    console.error("Refund failed", error);
    await collection.updateOne(filter, { $set: { paymentStatus: "refund_due" } });
  }
}

// called only from the signed webhook
export async function markOrderPaid(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId;
  if (!orderId || session.payment_status !== "paid" || typeof session.payment_intent !== "string") return;

  const updated = await (await orders()).findOneAndUpdate(
    { _id: toObjectId(orderId), paymentStatus: "unpaid" },
    { $set: { paymentStatus: "paid", paymentIntentId: session.payment_intent, updatedAt: new Date() } },
    { returnDocument: "after" },
  );

  // the customer may have cancelled while the payment page was still open
  if (updated && (updated.status === "cancelled" || updated.status === "rejected")) await refundOrder(updated);
}
