import type { ObjectId } from "mongodb";
import { LOCK_CELL_MINUTES } from "../constants/booking";
import { getDb } from "../db/client";
import type { TableLockDoc } from "../types/reservation";

const CELL_MS = LOCK_CELL_MINUTES * 60_000;

// the blocks of time a booking needs, its table time plus the gap before the next guests
export function cellsFor(startAt: Date, minutes: number) {
  const count = Math.ceil(minutes / LOCK_CELL_MINUTES);
  return Array.from({ length: count }, (_, i) => new Date(startAt.getTime() + i * CELL_MS));
}

async function getLocks() {
  const db = await getDb();
  return db.collection<TableLockDoc>("tableLocks");
}

export async function releaseLocks(reservationId: ObjectId) {
  const locks = await getLocks();
  await locks.deleteMany({ reservationId });
}

// the unique index on table and block makes this all or nothing, so two guests can never take the same table time
export async function tryLockTable(tableId: ObjectId, cells: Date[], reservationId: ObjectId) {
  const locks = await getLocks();

  try {
    await locks.insertMany(cells.map((cell) => ({ tableId, cell, reservationId })));
    return true;
  } catch (error) {
    await releaseLocks(reservationId);
    if ((error as { code?: number }).code === 11000) return false;
    throw error;
  }
}

export async function busyCells(tableIds: ObjectId[], from: Date, to: Date) {
  const locks = await getLocks();
  const rows = await locks.find({ tableId: { $in: tableIds }, cell: { $gte: from, $lt: to } }).toArray();

  const busy = new Map<string, Set<number>>();
  for (const row of rows) {
    const key = row.tableId.toString();
    busy.set(key, (busy.get(key) ?? new Set<number>()).add(row.cell.getTime()));
  }
  return busy;
}
