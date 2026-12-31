import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { verifyAccessToken } from "../auth/verifyToken";
import { ROLES, type Role } from "../constants/roles";
import { getDb } from "../db/client";
import { HttpError } from "../utils/httpError";
import { setRequestUser } from "../utils/requestUser";

export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new HttpError(401, "Sign in to continue");
  }

  const claims = await verifyAccessToken(header.slice(7).trim());
  const userId = claims.sub ?? claims.id;
  if (!userId) throw new HttpError(401, "The token has no user");

  const db = await getDb();
  const filter = ObjectId.isValid(userId) ? { $or: [{ _id: new ObjectId(userId) }, { id: userId }] } : { id: userId };
  const user = await db.collection("user").findOne(filter);

  if (!user) throw new HttpError(401, "This account no longer exists");
  // role and block status come from the database, never from the token
  if (user.isBlocked) throw new HttpError(403, "Your account is blocked");

  const role: Role = ROLES.includes(user.role) ? user.role : "customer";

  setRequestUser(req, {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    role,
  });

  next();
};
