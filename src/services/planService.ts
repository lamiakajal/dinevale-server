import { getDb } from "../db/client";
import { toObjectId } from "../utils/ownership";

export type Plan = "free" | "premium";

// the plan is read from the database, so a Premium plan only counts after the Stripe webhook set it
export async function getVendorPlan(userId: string): Promise<Plan> {
  const db = await getDb();
  const user = await db.collection("user").findOne({ _id: toObjectId(userId) });

  if (user?.subscriptionPlan !== "premium") return "free";

  const expiresAt = user.subscriptionExpiresAt ? new Date(user.subscriptionExpiresAt) : null;
  return !expiresAt || expiresAt > new Date() ? "premium" : "free";
}
