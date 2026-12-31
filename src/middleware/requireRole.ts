import type { RequestHandler } from "express";
import type { Role } from "../constants/roles";
import { HttpError } from "../utils/httpError";
import { getRequestUser } from "../utils/requestUser";

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    const user = getRequestUser(req);

    if (!roles.includes(user.role)) {
      throw new HttpError(403, "You do not have access to this resource");
    }

    next();
  };
}
