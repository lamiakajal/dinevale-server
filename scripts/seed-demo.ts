import { MongoClient, type Db, type ObjectId } from "mongodb";
import { demoItems } from "./demo/items";
import { demoRestaurants } from "./demo/restaurants";
import { worldItems } from "./demo/world-items";
import { worldRestaurants } from "./demo/world-restaurants";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("Set MONGODB_URI first");

const client = new MongoClient(uri);

async function slugToId(db: Db, name: string) {
  const rows = await db.collection(name).find({}).toArray();
  return new Map(rows.map((row) => [row.slug as string, row._id as ObjectId]));
}

function lookup(map: Map<string, ObjectId>, slug: string, label: string) {
  const id = map.get(slug);
  if (!id) throw new Error(`Unknown ${label} "${slug}". Run npm run seed:catalog first.`);
  return id;
}

async function main() {
  await client.connect();
  const db = client.db();
  const now = new Date();
  const nextYear = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());

  const categories = await slugToId(db, "categories");
  const cuisines = await slugToId(db, "cuisines");

  const restaurants = new Map<string, { id: ObjectId; ownerId: ObjectId; area: string; city: string }>();

  const allRestaurants = [...demoRestaurants, ...worldRestaurants];
  const allItems = [...demoItems, ...worldItems];

  for (const demo of allRestaurants) {
    // owners are demo accounts without a password, nobody can sign in as them
    const owner = await db.collection("user").findOneAndUpdate(
      { email: demo.ownerEmail },
      {
        $set: {
          name: demo.ownerName,
          role: "vendor",
          isBlocked: false,
          businessName: demo.name,
          subscriptionPlan: demo.premium ? "premium" : "free",
          subscriptionExpiresAt: demo.premium ? nextYear : null,
          isDemo: true,
          updatedAt: now,
        },
        $setOnInsert: { emailVerified: true, image: null, createdAt: now },
      },
      { upsert: true, returnDocument: "after" },
    );
    if (!owner) throw new Error(`Could not create the owner of ${demo.name}`);

    const restaurant = await db.collection("restaurants").findOneAndUpdate(
      { slug: demo.slug },
      {
        $set: {
          ownerId: owner._id,
          name: demo.name,
          description: demo.description,
          cuisineIds: demo.cuisines.map((slug) => lookup(cuisines, slug, "cuisine")),
          logo: null,
          cover: demo.cover,
          area: demo.area,
          city: demo.city,
          serviceModes: demo.serviceModes,
          isActive: true,
          approval: "approved",
          isVerified: demo.verified,
          premiumUntil: demo.premium ? nextYear : null,
          isDemo: true,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true, returnDocument: "after" },
    );
    if (!restaurant) throw new Error(`Could not create ${demo.name}`);

    restaurants.set(demo.slug, { id: restaurant._id, ownerId: owner._id, area: demo.area, city: demo.city });
  }

  for (const item of allItems) {
    const restaurant = restaurants.get(item.restaurant);
    if (!restaurant) throw new Error(`Unknown restaurant "${item.restaurant}"`);

    await db.collection("menuItems").updateOne(
      { restaurantId: restaurant.id, itemName: item.name },
      {
        $set: {
          vendorId: restaurant.ownerId,
          categoryId: lookup(categories, item.category, "category"),
          cuisineId: lookup(cuisines, item.cuisine, "cuisine"),
          description: item.description,
          price: item.price,
          location: `${restaurant.area}, ${restaurant.city}`,
          images: [`/images/menu/${item.file}`],
          variants: item.variants ?? [],
          addOns: item.addOns ?? [],
          dietaryTags: item.tags ?? [],
          prepTimeMinutes: null,
          status: "approved",
          isAvailable: true,
          // sample ratings for the demo, real reviews will replace them
          avgRating: item.rating,
          reviewCount: item.reviews,
          isDemo: true,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );
  }

  console.log(`Seeded ${allRestaurants.length} restaurants and ${allItems.length} menu items`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => client.close());
