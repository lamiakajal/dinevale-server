import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("Set MONGODB_URI first");

const client = new MongoClient(uri);

// copies the Premium end date of every active owner onto their restaurant, for plans bought before this was kept there
async function main() {
  await client.connect();
  const db = client.db();
  const now = new Date();

  const owners = await db
    .collection("user")
    .find({ subscriptionPlan: "premium", subscriptionExpiresAt: { $gt: now } })
    .toArray();

  for (const owner of owners) {
    await db.collection("restaurants").updateOne({ ownerId: owner._id }, { $set: { premiumUntil: owner.subscriptionExpiresAt } });
  }

  // restaurants whose owner no longer has Premium lose the mark
  const activeIds = owners.map((owner) => owner._id);
  await db.collection("restaurants").updateMany({ ownerId: { $nin: activeIds }, premiumUntil: { $ne: null } }, { $set: { premiumUntil: null } });

  console.log(`${owners.length} restaurants are Premium`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => client.close());
