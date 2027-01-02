import type { ObjectId } from "mongodb";

export type NotificationType = "order" | "reservation" | "menu" | "review" | "system";

export type NotificationDoc = {
  userId: ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  // an address inside the site, like /orders/abc
  link: string;
  readAt: Date | null;
  createdAt: Date;
};
