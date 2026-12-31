import type { Collection, WithId } from "mongodb";
import { getDb } from "../db/client";
import type { CatalogEntry, CatalogEntryDto, CatalogName } from "../types/catalog";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import { slugify } from "../utils/slug";

async function getCollection(name: CatalogName): Promise<Collection<CatalogEntry>> {
  const db = await getDb();
  return db.collection<CatalogEntry>(name);
}

function toDto(entry: WithId<CatalogEntry>): CatalogEntryDto {
  return {
    id: entry._id.toString(),
    name: entry.name,
    slug: entry.slug,
    image: entry.image,
    isActive: entry.isActive,
    sortOrder: entry.sortOrder,
  };
}

export async function listEntries(name: CatalogName, onlyActive: boolean) {
  const collection = await getCollection(name);
  const entries = await collection
    .find(onlyActive ? { isActive: true } : {})
    .sort({ sortOrder: 1, name: 1 })
    .toArray();

  return entries.map(toDto);
}

export async function createEntry(
  name: CatalogName,
  input: { name: string; image?: string | null; sortOrder?: number },
) {
  const collection = await getCollection(name);
  const slug = slugify(input.name);

  if (!slug) throw new HttpError(400, "Enter a name with letters or numbers");
  if (await collection.findOne({ slug })) {
    throw new HttpError(409, "An entry with this name already exists");
  }

  const now = new Date();
  const entry: CatalogEntry = {
    name: input.name,
    slug,
    image: input.image ?? null,
    isActive: true,
    sortOrder: input.sortOrder ?? 100,
    createdAt: now,
    updatedAt: now,
  };

  const result = await collection.insertOne(entry);
  return toDto({ ...entry, _id: result.insertedId });
}

export async function updateEntry(
  name: CatalogName,
  id: string,
  changes: { name?: string; image?: string | null; sortOrder?: number; isActive?: boolean },
) {
  if (Object.keys(changes).length === 0) {
    throw new HttpError(400, "Nothing to update");
  }

  const collection = await getCollection(name);
  // the slug stays the same when the name changes, so links keep working
  const updated = await collection.findOneAndUpdate(
    { _id: toObjectId(id) },
    { $set: { ...changes, updatedAt: new Date() } },
    { returnDocument: "after" },
  );

  if (!updated) throw new HttpError(404, "Entry not found");
  return toDto(updated);
}
