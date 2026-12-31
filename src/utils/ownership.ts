import { ObjectId } from "mongodb";
import { HttpError } from "./httpError";
import type { AuthUser } from "./requestUser";

export function toObjectId(value: string, label = "id") {
  if (!ObjectId.isValid(value)) {
    throw new HttpError(400, `Invalid ${label}`);
  }
  return new ObjectId(value);
}

// call this before every update or delete of something a user owns
export function assertOwner(ownerId: string | ObjectId, user: AuthUser) {
  if (ownerId.toString() !== user.id) {
    throw new HttpError(403, "You can only change your own resources");
  }
}
