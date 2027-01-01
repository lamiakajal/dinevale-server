import { bookingsPerDay, monthlySales, salesByGroup } from "./analyticsBreakdown";
import { getDb } from "../db/client";
import type { OrderDoc } from "../types/order";
import type { ReservationDoc } from "../types/reservation";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import type { AnalyticsRange } from "../validators/analytics";
import { buildRange, fillDays } from "./analyticsRange";
import { loadBookingSettings } from "./bookingRules";
import { findRestaurantByOwner } from "./restaurantService";

const round = (value: number) => Math.round(value * 100) / 100;

export async function getVendorAnalytics(user: AuthUser, range: AnalyticsRange) {
  const restaurant = await findRestaurantByOwner(user.id);
  if (!restaurant) throw new HttpError(404, "Create your restaurant profile first");

  const { timeZone } = await loadBookingSettings(restaurant._id);
  const { dates, from } = buildRange(range, timeZone);
  const vendorId = toObjectId(user.id);

  const db = await getDb();
  const orders = db.collection<OrderDoc>("orders");

  const [dailyRows, statusRows, itemRows, reservationRows] = await Promise.all([
    // sales count delivered orders only, orders count everything that was not cancelled or rejected
    orders
      .aggregate<{ _id: string; orders: number; revenue: number }>([
        { $match: { vendorId, createdAt: { $gte: from }, status: { $nin: ["cancelled", "rejected"] } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: timeZone } },
            orders: { $sum: 1 },
            revenue: { $sum: { $cond: [{ $eq: ["$status", "delivered"] }, "$total", 0] } },
          },
        },
      ])
      .toArray(),
    orders
      .aggregate<{ _id: string; count: number }>([
        { $match: { vendorId, createdAt: { $gte: from } } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ])
      .toArray(),
    orders
      .aggregate<{ _id: string; name: string; quantity: number; revenue: number }>([
        { $match: { vendorId, createdAt: { $gte: from }, status: "delivered" } },
        { $unwind: "$items" },
        { $group: { _id: "$items.itemId", name: { $first: "$items.name" }, quantity: { $sum: "$items.quantity" }, revenue: { $sum: "$items.lineTotal" } } },
        { $sort: { quantity: -1, revenue: -1 } },
        { $limit: 5 },
      ])
      .toArray(),
    db
      .collection<ReservationDoc>("reservations")
      .aggregate<{ _id: string; count: number; guests: number }>([
        { $match: { vendorId, startAt: { $gte: from } } },
        { $group: { _id: "$status", count: { $sum: 1 }, guests: { $sum: "$partySize" } } },
      ])
      .toArray(),
  ]);

  const daily = fillDays(
    dates,
    new Map(dailyRows.map((row) => [row._id, { orders: row.orders, revenue: round(row.revenue) }])),
    { orders: 0, revenue: 0 },
  );

  const orderStatus = Object.fromEntries(statusRows.map((row) => [row._id, row.count]));
  const reservationStatus = Object.fromEntries(reservationRows.map((row) => [row._id, row.count]));
  const kept = reservationRows.filter((row) => !["declined", "cancelled", "no_show"].includes(row._id));

  const revenue = round(daily.reduce((sum, day) => sum + day.revenue, 0));
  const delivered = orderStatus.delivered ?? 0;

  const [monthly, bookings, topCategories] = await Promise.all([
    monthlySales({ vendorId }, timeZone),
    bookingsPerDay({ vendorId }, from, dates, timeZone),
    salesByGroup({ vendorId }, from, "category"),
  ]);

  return {
    monthly,
    bookings,
    topCategories,
    range,
    timeZone,
    summary: {
      orders: daily.reduce((sum, day) => sum + day.orders, 0),
      revenue,
      delivered,
      averageOrder: delivered > 0 ? round(revenue / delivered) : 0,
      pendingOrders: orderStatus.pending ?? 0,
      reservations: kept.reduce((sum, row) => sum + row.count, 0),
      guests: kept.reduce((sum, row) => sum + row.guests, 0),
      rating: restaurant.avgRating ?? 0,
      reviewCount: restaurant.reviewCount ?? 0,
    },
    daily,
    topItems: itemRows.map((row) => ({ name: row.name, quantity: row.quantity, revenue: round(row.revenue) })),
    orderStatus,
    reservationStatus,
  };
}
