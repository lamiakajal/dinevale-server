import { getDb } from "../db/client";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import { POINTS_PER_REWARD, REWARD_VALUE, pointsEarned, tierFor } from "./loyaltyRules";

async function earnedBy(userId: string) {
  const db = await getDb();
  const orders = await db
    .collection("orders")
    .find({ customerId: toObjectId(userId), status: "delivered" }, { projection: { total: 1 } })
    .toArray();
  return pointsEarned(orders.map((order) => order.total as number));
}

export async function getLoyalty(userId: string) {
  const db = await getDb();
  const user = await db.collection("user").findOne({ _id: toObjectId(userId) });
  const earned = await earnedBy(userId);

  return {
    balance: Math.max(0, earned - ((user?.pointsSpent as number | undefined) ?? 0)),
    earned,
    tier: tierFor(earned),
    pointsPerReward: POINTS_PER_REWARD,
    rewardValue: REWARD_VALUE,
  };
}

// one conditional update, so two orders sent at once cannot spend the same points
export async function spendReward(userId: string) {
  const db = await getDb();
  const limit = (await earnedBy(userId)) - POINTS_PER_REWARD;

  const result = await db.collection("user").updateOne(
    { _id: toObjectId(userId), $expr: { $lte: [{ $ifNull: ["$pointsSpent", 0] }, limit] } },
    { $inc: { pointsSpent: POINTS_PER_REWARD } },
  );
  if (result.modifiedCount !== 1) throw new HttpError(409, "You do not have enough points yet");
}

export async function refundPoints(userId: string, points: number) {
  const db = await getDb();
  await db.collection("user").updateOne({ _id: toObjectId(userId) }, { $inc: { pointsSpent: -points } });
}
