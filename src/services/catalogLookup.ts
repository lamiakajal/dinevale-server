import type { ObjectId } from "mongodb";
import { getDb } from "../db/client";
import type { CatalogName } from "../types/catalog";

// turns slugs from the query string into ids, unknown slugs simply match nothing
export async function idsForSlugs(name: CatalogName, slugs: string[]): Promise<ObjectId[]> {
  const db = await getDb();
  const entries = await db.collection(name).find({ slug: { $in: slugs }, isActive: true }).toArray();
  return entries.map((entry) => entry._id);
}
