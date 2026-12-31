import { env } from "../config/env";
import { FREE_ACTIVE_ITEM_LIMIT } from "../constants/menu";
import { getDb } from "../db/client";
import type { TransactionDoc } from "../types/payment";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import { getVendorPlan } from "./planService";
import { getStripe } from "./stripe";

async function findVendor(userId: string) {
  const db = await getDb();
  return db.collection("user").findOne({ _id: toObjectId(userId) });
}

// the vendor always comes from the verified token, nobody can start a session for someone else
export async function createCheckoutSession(user: AuthUser) {
  if (!env.STRIPE_PREMIUM_PRICE_ID) throw new HttpError(503, "Payments are not set up yet");
  if ((await getVendorPlan(user.id)) === "premium") throw new HttpError(409, "You already have Premium");

  const vendor = await findVendor(user.id);
  const clientUrl = env.clientOrigins[0];

  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: env.STRIPE_PREMIUM_PRICE_ID, quantity: 1 }],
    ...(vendor?.stripeCustomerId ? { customer: vendor.stripeCustomerId as string } : { customer_email: user.email }),
    client_reference_id: user.id,
    metadata: { vendorId: user.id },
    subscription_data: { metadata: { vendorId: user.id } },
    success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/payment/cancel`,
  });

  if (!session.url) throw new HttpError(502, "The payment page could not be started");
  return { url: session.url };
}

// Stripe's customer portal lets the vendor cancel or update the card
export async function createPortalSession(user: AuthUser) {
  const vendor = await findVendor(user.id);
  if (!vendor?.stripeCustomerId) throw new HttpError(400, "You have no subscription to manage");

  const session = await getStripe().billingPortal.sessions.create({
    customer: vendor.stripeCustomerId as string,
    return_url: `${env.clientOrigins[0]}/dashboard/vendor/subscription`,
  });

  return { url: session.url };
}

export async function getSubscriptionStatus(user: AuthUser) {
  const vendor = await findVendor(user.id);
  const db = await getDb();
  const rows = await db
    .collection<TransactionDoc>("transactions")
    .find({ vendorId: toObjectId(user.id) })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();

  return {
    plan: await getVendorPlan(user.id),
    expiresAt: (vendor?.subscriptionExpiresAt as Date | null | undefined) ?? null,
    canManage: Boolean(vendor?.stripeCustomerId),
    transactions: rows.map((row) => ({
      id: row._id.toString(),
      amount: row.amount,
      currency: row.currency,
      status: row.status,
      createdAt: row.createdAt,
    })),
  };
}

export async function activatePremium(vendorId: string, expiresAt: Date, customerId?: string, subscriptionId?: string) {
  const db = await getDb();
  await db.collection("user").updateOne(
    { _id: toObjectId(vendorId) },
    {
      $set: {
        subscriptionPlan: "premium",
        subscriptionExpiresAt: expiresAt,
        updatedAt: new Date(),
        ...(customerId && { stripeCustomerId: customerId }),
        ...(subscriptionId && { stripeSubscriptionId: subscriptionId }),
      },
    },
  );

  // the public pages read Premium from the restaurant, so it is kept there too
  await db.collection("restaurants").updateOne({ ownerId: toObjectId(vendorId) }, { $set: { premiumUntil: expiresAt } });
}

// when Premium ends, only the oldest dishes up to the free limit stay active
export async function downgradeVendor(vendorId: string) {
  const db = await getDb();
  const id = toObjectId(vendorId);
  const now = new Date();

  await db.collection("user").updateOne(
    { _id: id },
    { $set: { subscriptionPlan: "free", subscriptionExpiresAt: now, updatedAt: now }, $unset: { stripeSubscriptionId: "" } },
  );

  await db.collection("restaurants").updateOne({ ownerId: id }, { $set: { premiumUntil: null } });

  const items = await db
    .collection("menuItems")
    .find({ vendorId: id, status: { $in: ["pending", "approved"] } })
    .sort({ createdAt: 1 })
    .toArray();
  const extra = items.slice(FREE_ACTIVE_ITEM_LIMIT);

  if (extra.length > 0) {
    await db
      .collection("menuItems")
      .updateMany({ _id: { $in: extra.map((item) => item._id) } }, { $set: { status: "inactive", updatedAt: now } });
  }
}
