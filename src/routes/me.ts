import { Router } from "express";
import { getDb } from "../db/client";
import { authenticate } from "../middleware/authenticate";
import { writeLimiter } from "../middleware/rateLimit";
import { getLoyalty } from "../services/loyaltyService";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import { getRequestUser } from "../utils/requestUser";
import { profileSchema } from "../validators/profile";

export const meRouter = Router();

meRouter.use(authenticate);

async function readProfile(userId: string) {
  const db = await getDb();
  const user = await db.collection("user").findOne({ _id: toObjectId(userId) });

  if (!user) throw new HttpError(404, "Account not found");

  return {
    id: user._id.toString(),
    name: user.name as string,
    email: user.email as string,
    image: (user.image as string | null | undefined) ?? null,
    role: (user.role as string | undefined) ?? "customer",
    phone: (user.phone as string | undefined) ?? null,
    savedAddress: (user.savedAddress as string | undefined) ?? null,
    businessName: (user.businessName as string | undefined) ?? null,
    createdAt: user.createdAt as Date,
  };
}

meRouter.get("/loyalty", async (req, res) => {
  res.json(await getLoyalty(getRequestUser(req).id));
});

meRouter.get("/", async (req, res) => {
  res.json({ user: await readProfile(getRequestUser(req).id) });
});

meRouter.patch("/", writeLimiter, async (req, res) => {
  const user = getRequestUser(req);
  const changes = profileSchema.parse(req.body);

  if (Object.keys(changes).length === 0) {
    throw new HttpError(400, "Nothing to update");
  }

  const set: Record<string, unknown> = { updatedAt: new Date() };
  const unset: Record<string, ""> = {};

  for (const [key, value] of Object.entries(changes)) {
    if (value === null) unset[key] = "";
    else set[key] = value;
  }

  const db = await getDb();
  await db.collection("user").updateOne(
    { _id: toObjectId(user.id) },
    { $set: set, ...(Object.keys(unset).length > 0 && { $unset: unset }) },
  );

  res.json({ user: await readProfile(user.id) });
});
