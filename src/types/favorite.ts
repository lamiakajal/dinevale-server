import type { ObjectId } from "mongodb";

export type FavoriteTarget = "item" | "restaurant";

export type FavoriteDoc = {
  userId: ObjectId;
  targetType: FavoriteTarget;
  targetId: ObjectId;
  createdAt: Date;
};
