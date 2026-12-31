import type { ObjectId } from "mongodb";

export type ReviewTarget = "item" | "restaurant";

export type ReviewDoc = {
  orderId: ObjectId;
  customerId: ObjectId;
  restaurantId: ObjectId;
  vendorId: ObjectId;
  targetType: ReviewTarget;
  targetId: ObjectId;
  rating: number;
  comment: string;
  createdAt: Date;
};
