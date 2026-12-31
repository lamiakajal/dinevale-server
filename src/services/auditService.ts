import { getDb } from "../db/client";
import type { AuditDoc, AuditTarget } from "../types/admin";
import { toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";

// every admin decision leaves a line, so it is clear who approved, rejected, blocked or deleted what
export async function logAction(
  actor: AuthUser,
  action: string,
  targetType: AuditTarget,
  targetId: string,
  details?: Record<string, unknown>,
) {
  const db = await getDb();
  await db.collection<AuditDoc>("auditLogs").insertOne({
    actorId: toObjectId(actor.id),
    action,
    targetType,
    targetId,
    details,
    createdAt: new Date(),
  });
}

export async function listAuditLogs(page: number, limit: number) {
  const db = await getDb();
  const logs = db.collection<AuditDoc>("auditLogs");

  const total = await logs.countDocuments();
  const rows = await logs
    .find()
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .toArray();

  const actors = await db
    .collection("user")
    .find({ _id: { $in: rows.map((row) => row.actorId) } })
    .toArray();
  const names = new Map(actors.map((actor) => [actor._id.toString(), actor.name as string]));

  return {
    items: rows.map((row) => ({
      id: row._id.toString(),
      actorName: names.get(row.actorId.toString()) ?? "Unknown",
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      details: row.details ?? null,
      createdAt: row.createdAt,
    })),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
