import { getDb } from "./client";

export async function ensureCatalogIndexes() {
  const db = await getDb();

  for (const name of ["categories", "cuisines"]) {
    await db.collection(name).createIndex({ slug: 1 }, { unique: true });
    await db.collection(name).createIndex({ isActive: 1, sortOrder: 1 });
  }
}

export async function ensureMarketplaceIndexes() {
  const db = await getDb();
  await db.collection("groupCarts").createIndex({ code: 1 }, { unique: true });

  const restaurants = db.collection("restaurants");
  await restaurants.createIndex({ ownerId: 1 }, { unique: true });
  await restaurants.createIndex({ slug: 1 }, { unique: true });

  const menuItems = db.collection("menuItems");
  await menuItems.createIndex({ vendorId: 1, status: 1 });
  await menuItems.createIndex({ restaurantId: 1 });
  await menuItems.createIndex({ status: 1, isAvailable: 1, categoryId: 1, cuisineId: 1, price: 1 });

  const orders = db.collection("orders");
  await orders.createIndex({ customerId: 1, createdAt: -1 });
  await orders.createIndex({ vendorId: 1, status: 1, createdAt: -1 });
  await orders.createIndex({ customerId: 1, restaurantId: 1, scheduledFor: 1 });
  await orders.createIndex({ "items.itemId": 1 });

  await db.collection("auditLogs").createIndex({ createdAt: -1 });
  await db.collection("user").createIndex({ role: 1, createdAt: -1 });

  await db.collection("bookingSettings").createIndex({ restaurantId: 1 }, { unique: true });
  const tables = db.collection("tables");
  await tables.createIndex({ restaurantId: 1, name: 1 }, { unique: true });
  await tables.createIndex({ vendorId: 1 });

  // two bookings can never hold the same table at the same moment
  await db.collection("tableLocks").createIndex({ tableId: 1, cell: 1 }, { unique: true });
  await db.collection("tableLocks").createIndex({ reservationId: 1 });

  const reservations = db.collection("reservations");
  await reservations.createIndex({ customerId: 1, startAt: -1 });
  await reservations.createIndex({ restaurantId: 1, startAt: 1 });
  await reservations.createIndex({ vendorId: 1, startAt: 1 });

  const reviews = db.collection("reviews");
  // one review for each order and target, so a dish in an order can only be rated once
  await reviews.createIndex({ orderId: 1, targetType: 1, targetId: 1 }, { unique: true });
  await reviews.createIndex({ targetType: 1, targetId: 1, createdAt: -1 });
  await reviews.createIndex({ vendorId: 1, createdAt: -1 });

  const favorites = db.collection("favorites");
  // saving the same dish twice changes nothing
  await favorites.createIndex({ userId: 1, targetType: 1, targetId: 1 }, { unique: true });
  await favorites.createIndex({ userId: 1, targetType: 1, createdAt: -1 });

  const notifications = db.collection("notifications");
  await notifications.createIndex({ userId: 1, createdAt: -1 });
  await notifications.createIndex({ userId: 1, readAt: 1 });

  // the charts read orders and users by date
  await db.collection("orders").createIndex({ createdAt: -1 });
  await db.collection("orders").createIndex({ vendorId: 1, createdAt: -1 });
  await db.collection("user").createIndex({ createdAt: -1 });

  const transactions = db.collection("transactions");
  await transactions.createIndex({ vendorId: 1, createdAt: -1 });
  await transactions.createIndex({ createdAt: -1 });
  // an invoice is only ever recorded once
  await transactions.createIndex({ stripeInvoiceId: 1 }, { unique: true, sparse: true });
}
