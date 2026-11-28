import { MongoClient, type Db } from "mongodb";
import { env } from "../config/env";

let clientPromise: Promise<MongoClient> | undefined;

function getClient() {
  // one connection shared by every request, retried if the first attempt fails
  clientPromise ??= new MongoClient(env.MONGODB_URI).connect().catch((error) => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getClient();
  return client.db();
}
