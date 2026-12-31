import { getDb } from "../db/client";
import type { TransactionDoc } from "../types/payment";

export async function listTransactions(page: number, limit: number) {
  const db = await getDb();
  const transactions = db.collection<TransactionDoc>("transactions");

  const total = await transactions.countDocuments();
  const rows = await transactions
    .find()
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .toArray();

  const vendors = await db
    .collection("user")
    .find({ _id: { $in: rows.map((row) => row.vendorId) } })
    .toArray();
  const byId = new Map(vendors.map((vendor) => [vendor._id.toString(), vendor]));

  return {
    items: rows.map((row) => {
      const vendor = byId.get(row.vendorId.toString());
      return {
        id: row._id.toString(),
        vendorId: row.vendorId.toString(),
        vendorName: (vendor?.name as string | undefined) ?? "Unknown",
        businessName: (vendor?.businessName as string | undefined) ?? null,
        plan: row.plan,
        amount: row.amount,
        currency: row.currency,
        status: row.status,
        createdAt: row.createdAt,
      };
    }),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
