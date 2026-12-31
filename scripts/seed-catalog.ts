import { MongoClient } from "mongodb";
import { categorySeed, cuisineSeed } from "../src/constants/catalog";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("Set MONGODB_URI first");

const client = new MongoClient(uri);

async function seed(name: string, entries: { name: string; slug: string; image: string | null }[]) {
  const collection = client.db().collection(name);

  await collection.createIndex({ slug: 1 }, { unique: true });
  await collection.createIndex({ isActive: 1, sortOrder: 1 });

  for (const [index, entry] of entries.entries()) {
    const now = new Date();
    await collection.updateOne(
      { slug: entry.slug },
      {
        $set: { name: entry.name, image: entry.image, sortOrder: index, updatedAt: now },
        $setOnInsert: { isActive: true, createdAt: now },
      },
      { upsert: true },
    );
  }

  console.log(`${name}: ${entries.length} entries`);
}

async function main() {
  await client.connect();
  await seed("categories", categorySeed);
  await seed("cuisines", cuisineSeed);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => client.close());
