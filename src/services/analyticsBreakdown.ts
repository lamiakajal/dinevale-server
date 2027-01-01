import type { Document } from "mongodb";
import { getDb } from "../db/client";
import { lastMonths } from "./analyticsMonths";

const round = (value: number) => Math.round(value * 100) / 100;

function byPeriod(format: string, timezone: string) {
  return { $dateToString: { format, date: "$createdAt", timezone } };
}

// delivered sales for each of the last twelve months, empty months included
export async function monthlySales(match: Document, timeZone: string) {
  const db = await getDb();
  const { months, from } = lastMonths(timeZone);

  const rows = await db
    .collection("orders")
    .aggregate<{ _id: string; orders: number; revenue: number }>([
      { $match: { ...match, status: "delivered", createdAt: { $gte: from } } },
      { $group: { _id: byPeriod("%Y-%m", timeZone), orders: { $sum: 1 }, revenue: { $sum: "$total" } } },
    ])
    .toArray();
  const byMonth = new Map(rows.map((row) => [row._id, row]));

  return months.map((month) => ({
    month,
    orders: byMonth.get(month)?.orders ?? 0,
    revenue: round(byMonth.get(month)?.revenue ?? 0),
  }));
}

// what sells best, grouped by the category or cuisine of each delivered dish
export async function salesByGroup(match: Document, from: Date, group: "category" | "cuisine") {
  const db = await getDb();
  const source = group === "category" ? "categories" : "cuisines";

  const rows = await db
    .collection("orders")
    .aggregate<{ name: string; value: number }>([
      { $match: { ...match, status: "delivered", createdAt: { $gte: from } } },
      { $unwind: "$items" },
      { $lookup: { from: "menuItems", localField: "items.itemId", foreignField: "_id", as: "dish" } },
      { $unwind: "$dish" },
      { $group: { _id: `$dish.${group}Id`, value: { $sum: "$items.lineTotal" } } },
      { $sort: { value: -1 } },
      { $limit: 5 },
      { $lookup: { from: source, localField: "_id", foreignField: "_id", as: "entry" } },
      { $unwind: "$entry" },
      { $project: { _id: 0, name: "$entry.name", value: 1 } },
    ])
    .toArray();

  return rows.map((row) => ({ name: row.name, value: round(row.value) }));
}

export async function bookingsPerDay(match: Document, from: Date, dates: string[], timeZone: string) {
  const db = await getDb();
  const rows = await db
    .collection("reservations")
    .aggregate<{ _id: string; count: number }>([
      { $match: { ...match, createdAt: { $gte: from } } },
      { $group: { _id: byPeriod("%Y-%m-%d", timeZone), count: { $sum: 1 } } },
    ])
    .toArray();
  const byDay = new Map(rows.map((row) => [row._id, row.count]));

  return dates.map((date) => ({ date, bookings: byDay.get(date) ?? 0 }));
}

export async function countByStatus(collection: "orders" | "reservations", match: Document, from: Date) {
  const db = await getDb();
  const rows = await db
    .collection(collection)
    .aggregate<{ _id: string; count: number }>([
      { $match: { ...match, createdAt: { $gte: from } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ])
    .toArray();

  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}
