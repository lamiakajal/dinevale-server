import { getDb } from "../db/client";
import type { OrderDoc } from "../types/order";
import type { TransactionDoc } from "../types/payment";
import type { AnalyticsRange } from "../validators/analytics";
import { bookingsPerDay, countByStatus, monthlySales, salesByGroup } from "./analyticsBreakdown";
import { buildRange } from "./analyticsRange";

const TIME_ZONE = "Asia/Dhaka";
const round = (value: number) => Math.round(value * 100) / 100;

function byDay(timezone: string) {
  return { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone } };
}

export async function getAdminAnalytics(range: AnalyticsRange) {
  const { dates, from } = buildRange(range, TIME_ZONE);
  const db = await getDb();

  const [userRows, orderRows, paymentRows, roleRows, restaurantRows] = await Promise.all([
    db
      .collection("user")
      .aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: from } } },
        { $group: { _id: byDay(TIME_ZONE), count: { $sum: 1 } } },
      ])
      .toArray(),
    // sales are delivered orders, the money restaurants actually earned through the platform
    db
      .collection<OrderDoc>("orders")
      .aggregate<{ _id: string; orders: number; sales: number }>([
        { $match: { createdAt: { $gte: from }, status: { $nin: ["cancelled", "rejected"] } } },
        {
          $group: {
            _id: byDay(TIME_ZONE),
            orders: { $sum: 1 },
            sales: { $sum: { $cond: [{ $eq: ["$status", "delivered"] }, "$total", 0] } },
          },
        },
      ])
      .toArray(),
    db
      .collection<TransactionDoc>("transactions")
      .aggregate<{ _id: string; amount: number }>([
        { $match: { createdAt: { $gte: from }, status: "paid" } },
        { $group: { _id: byDay(TIME_ZONE), amount: { $sum: "$amount" } } },
      ])
      .toArray(),
    db.collection("user").aggregate<{ _id: string | null; count: number }>([{ $group: { _id: "$role", count: { $sum: 1 } } }]).toArray(),
    db
      .collection<OrderDoc>("orders")
      .aggregate<{ _id: unknown; orders: number; sales: number }>([
        { $match: { createdAt: { $gte: from }, status: "delivered" } },
        { $group: { _id: "$restaurantId", orders: { $sum: 1 }, sales: { $sum: "$total" } } },
        { $sort: { sales: -1 } },
        { $limit: 5 },
      ])
      .toArray(),
  ]);

  const names = await db
    .collection("restaurants")
    .find({ _id: { $in: restaurantRows.map((row) => row._id as never) } })
    .toArray();
  const nameById = new Map(names.map((restaurant) => [restaurant._id.toString(), restaurant.name as string]));

  const users = new Map(userRows.map((row) => [row._id, { newUsers: row.count }]));
  const orders = new Map(orderRows.map((row) => [row._id, { orders: row.orders, sales: round(row.sales) }]));
  const payments = new Map(paymentRows.map((row) => [row._id, { subscriptions: round(row.amount) }]));

  const daily = dates.map((date) => ({
    date,
    ...(users.get(date) ?? { newUsers: 0 }),
    ...(orders.get(date) ?? { orders: 0, sales: 0 }),
    ...(payments.get(date) ?? { subscriptions: 0 }),
  }));

  const [monthly, orderStatus, bookings, topCategories, topCuisines] = await Promise.all([
    monthlySales({}, TIME_ZONE),
    countByStatus("orders", {}, from),
    bookingsPerDay({}, from, dates, TIME_ZONE),
    salesByGroup({}, from, "category"),
    salesByGroup({}, from, "cuisine"),
  ]);

  return {
    monthly,
    orderStatus,
    bookings,
    topCategories,
    topCuisines,
    range,
    timeZone: TIME_ZONE,
    summary: {
      newUsers: daily.reduce((sum, day) => sum + day.newUsers, 0),
      orders: daily.reduce((sum, day) => sum + day.orders, 0),
      sales: round(daily.reduce((sum, day) => sum + day.sales, 0)),
      subscriptionRevenue: round(daily.reduce((sum, day) => sum + day.subscriptions, 0)),
    },
    daily,
    roles: Object.fromEntries(roleRows.map((row) => [row._id ?? "customer", row.count])),
    topRestaurants: restaurantRows.map((row) => ({
      name: nameById.get(String(row._id)) ?? "Restaurant",
      orders: row.orders,
      sales: round(row.sales),
    })),
  };
}
