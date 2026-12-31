import type { Request } from "express";
import type { Role } from "../constants/roles";
import { HttpError } from "./httpError";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: Role;
};

// the verified user is kept next to the request instead of a global Express type patch
const users = new WeakMap<Request, AuthUser>();

export function setRequestUser(req: Request, user: AuthUser) {
  users.set(req, user);
}

export function getRequestUser(req: Request): AuthUser {
  const user = users.get(req);
  if (!user) throw new HttpError(401, "Sign in to continue");
  return user;
}
