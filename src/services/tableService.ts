import type { Collection, WithId } from "mongodb";
import { getDb } from "../db/client";
import type { TableDoc } from "../types/booking";
import { HttpError } from "../utils/httpError";
import { assertOwner, toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import type { CreateTableInput, UpdateTableInput } from "../validators/booking";
import { requireDineInRestaurant } from "./bookingSettingsService";

async function getCollection(): Promise<Collection<TableDoc>> {
  const db = await getDb();
  return db.collection<TableDoc>("tables");
}

function toTableDto(table: WithId<TableDoc>) {
  return {
    id: table._id.toString(),
    name: table.name,
    capacity: table.capacity,
    area: table.area,
    isActive: table.isActive,
  };
}

async function findOwnedTable(user: AuthUser, id: string) {
  const collection = await getCollection();
  const table = await collection.findOne({ _id: toObjectId(id, "table id") });

  if (!table) throw new HttpError(404, "Table not found");
  assertOwner(table.vendorId, user);

  return table;
}

export async function listTables(user: AuthUser) {
  const restaurant = await requireDineInRestaurant(user);
  const collection = await getCollection();
  const tables = await collection.find({ restaurantId: restaurant._id }).sort({ name: 1 }).toArray();

  return tables.map(toTableDto);
}

export async function createTable(user: AuthUser, input: CreateTableInput) {
  const restaurant = await requireDineInRestaurant(user);
  const collection = await getCollection();

  if (await collection.findOne({ restaurantId: restaurant._id, name: input.name })) {
    throw new HttpError(409, "You already have a table with this name");
  }

  const now = new Date();
  const doc: TableDoc = {
    restaurantId: restaurant._id,
    vendorId: restaurant.ownerId,
    name: input.name,
    capacity: input.capacity,
    area: input.area,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  const result = await collection.insertOne(doc);
  return toTableDto({ ...doc, _id: result.insertedId });
}

export async function updateTable(user: AuthUser, id: string, changes: UpdateTableInput) {
  if (Object.keys(changes).length === 0) throw new HttpError(400, "Nothing to update");

  const table = await findOwnedTable(user, id);
  const collection = await getCollection();

  if (changes.name && changes.name !== table.name) {
    if (await collection.findOne({ restaurantId: table.restaurantId, name: changes.name })) {
      throw new HttpError(409, "You already have a table with this name");
    }
  }

  const updated = await collection.findOneAndUpdate(
    { _id: table._id },
    { $set: { ...changes, updatedAt: new Date() } },
    { returnDocument: "after" },
  );

  if (!updated) throw new HttpError(404, "Table not found");
  return toTableDto(updated);
}

export async function deleteTable(user: AuthUser, id: string) {
  const table = await findOwnedTable(user, id);
  const db = await getDb();

  const upcoming = await db.collection("reservations").countDocuments({
    tableId: table._id,
    status: { $in: ["pending", "confirmed", "seated"] },
    startAt: { $gte: new Date() },
  });
  if (upcoming > 0) {
    throw new HttpError(409, "This table has upcoming bookings, turn it off instead of deleting it");
  }

  const collection = await getCollection();
  await collection.deleteOne({ _id: table._id });
}
