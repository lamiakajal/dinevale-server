import type { ObjectId } from "mongodb";

export type AuditTarget = "menuItem" | "user" | "category" | "cuisine" | "review" | "restaurant";

export type AuditDoc = {
  actorId: ObjectId;
  action: string;
  targetType: AuditTarget;
  targetId: string;
  details?: Record<string, unknown>;
  createdAt: Date;
};
