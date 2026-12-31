import { getDb } from "../db/client";

export async function getAdminStats() {
  const db = await getDb();
  const users = db.collection("user");
  const menuItems = db.collection("menuItems");
  const orders = db.collection("orders");

  const [totalUsers, vendors, customers, restaurants, items, pendingItems, totalOrders, pendingOrders] = await Promise.all([
    users.countDocuments(),
    users.countDocuments({ role: "vendor" }),
    users.countDocuments({ role: { $in: ["customer", null] } }),
    db.collection("restaurants").countDocuments(),
    menuItems.countDocuments(),
    menuItems.countDocuments({ status: "pending" }),
    orders.countDocuments(),
    orders.countDocuments({ status: "pending" }),
  ]);

  return {
    users: totalUsers,
    vendors,
    customers,
    restaurants,
    menuItems: items,
    pendingMenuItems: pendingItems,
    orders: totalOrders,
    pendingOrders,
  };
}
