import type Stripe from "stripe";
import { getDb } from "../db/client";
import type { TransactionDoc } from "../types/payment";
import { toObjectId } from "../utils/ownership";
import { markOrderPaid } from "./orderPaymentService";
import { getStripe } from "./stripe";
import { activatePremium, downgradeVendor } from "./subscriptionService";

function periodEnd(subscription: Stripe.Subscription): Date {
  // newer API versions keep the period on the subscription item
  const item = subscription.items.data[0] as unknown as { current_period_end?: number } | undefined;
  const legacy = (subscription as unknown as { current_period_end?: number }).current_period_end;
  const seconds = legacy ?? item?.current_period_end;

  if (!seconds) throw new Error("The subscription has no period end");
  return new Date(seconds * 1000);
}

function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  type Ref = string | { id: string } | null | undefined;
  const raw = invoice as unknown as { subscription?: Ref; parent?: { subscription_details?: { subscription?: Ref } } };
  const value = raw.subscription ?? raw.parent?.subscription_details?.subscription;

  return typeof value === "string" ? value : (value?.id ?? null);
}

async function syncSubscription(subscriptionId: string, customerId?: string) {
  const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
  const vendorId = subscription.metadata.vendorId;

  if (!vendorId || !["active", "trialing"].includes(subscription.status)) return null;

  await activatePremium(
    vendorId,
    periodEnd(subscription),
    customerId ?? (typeof subscription.customer === "string" ? subscription.customer : undefined),
    subscription.id,
  );
  return vendorId;
}

async function recordTransaction(invoice: Stripe.Invoice, status: TransactionDoc["status"], eventId: string) {
  const subscriptionId = invoiceSubscriptionId(invoice);
  if (!subscriptionId || !invoice.id) return;

  const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
  const vendorId = subscription.metadata.vendorId;
  if (!vendorId) return;

  const cents = status === "paid" ? invoice.amount_paid : invoice.amount_due;
  const db = await getDb();

  await db.collection<TransactionDoc>("transactions").updateOne(
    { stripeInvoiceId: invoice.id },
    {
      $setOnInsert: {
        vendorId: toObjectId(vendorId),
        plan: "premium",
        amount: cents / 100,
        currency: invoice.currency.toUpperCase(),
        status,
        stripeInvoiceId: invoice.id,
        stripeSubscriptionId: subscriptionId,
        stripeEventId: eventId,
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
}

async function dispatch(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.mode === "payment") await markOrderPaid(session);
      if (session.mode === "subscription" && typeof session.subscription === "string") {
        await syncSubscription(session.subscription, typeof session.customer === "string" ? session.customer : undefined);
      }
      break;
    }
    case "invoice.paid": {
      const invoice = event.data.object;
      const subscriptionId = invoiceSubscriptionId(invoice);
      if (subscriptionId) await syncSubscription(subscriptionId);
      await recordTransaction(invoice, "paid", event.id);
      break;
    }
    case "invoice.payment_failed": {
      await recordTransaction(event.data.object, "failed", event.id);
      break;
    }
    case "customer.subscription.deleted": {
      const vendorId = event.data.object.metadata.vendorId;
      if (vendorId) await downgradeVendor(vendorId);
      break;
    }
    default:
      break;
  }
}

// a repeated event is acknowledged and ignored, and a failed one is released so Stripe can retry it
export async function handleStripeEvent(event: Stripe.Event) {
  const db = await getDb();
  const processed = db.collection<{ _id: string; createdAt: Date }>("stripeEvents");

  try {
    await processed.insertOne({ _id: event.id, createdAt: new Date() });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return;
    throw error;
  }

  try {
    await dispatch(event);
  } catch (error) {
    await processed.deleteOne({ _id: event.id });
    throw error;
  }
}
