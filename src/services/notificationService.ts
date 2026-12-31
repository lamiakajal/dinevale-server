import { ObjectId } from "mongodb";
import { env } from "../config/env";
import { getDb } from "../db/client";
import type { NotificationDoc, NotificationType } from "../types/notification";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import type { AuthUser } from "../utils/requestUser";
import type { NotificationListQuery } from "../validators/notification";
import { escapeHtml, sendMail } from "./mailer";

type Payload = { type: NotificationType; title: string; body: string; link: string };

async function notificationsCollection() {
  const db = await getDb();
  return db.collection<NotificationDoc>("notifications");
}

// saves a notification and emails it unless the person turned email off.
// It never throws, a failed email must not undo an order or a booking.
export async function notify(userId: ObjectId | string, payload: Payload) {
  try {
    const id = typeof userId === "string" ? toObjectId(userId) : userId;
    const notifications = await notificationsCollection();
    await notifications.insertOne({ userId: id, ...payload, readAt: null, createdAt: new Date() });

    const db = await getDb();
    const user = await db.collection("user").findOne({ _id: id });
    if (!user?.email || user.emailNotifications === false) return;

    const url = `${env.clientOrigins[0]}${payload.link}`;
    await sendMail({
      to: user.email as string,
      subject: payload.title,
      text: `${payload.body}\n\nOpen it here: ${url}`,
      html: `<p>${escapeHtml(payload.body)}</p><p><a href="${escapeHtml(url)}">Open it on DineVale</a></p>`,
    }).catch((error) => console.error("The email could not be sent", error));
  } catch (error) {
    console.error("The notification could not be saved", error);
  }
}

function toDto(notification: NotificationDoc & { _id: ObjectId }) {
  return {
    id: notification._id.toString(),
    type: notification.type,
    title: notification.title,
    body: notification.body,
    link: notification.link,
    read: notification.readAt !== null,
    createdAt: notification.createdAt,
  };
}

export async function listNotifications(user: AuthUser, query: NotificationListQuery) {
  const notifications = await notificationsCollection();
  const filter = { userId: toObjectId(user.id), ...(query.unread && { readAt: null }) };

  const total = await notifications.countDocuments(filter);
  const rows = await notifications
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .toArray();

  return {
    items: rows.map(toDto),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function countUnread(user: AuthUser) {
  const notifications = await notificationsCollection();
  return { unread: await notifications.countDocuments({ userId: toObjectId(user.id), readAt: null }) };
}

export async function markRead(user: AuthUser, id: string) {
  const notifications = await notificationsCollection();
  const result = await notifications.updateOne(
    { _id: toObjectId(id, "notification id"), userId: toObjectId(user.id), readAt: null },
    { $set: { readAt: new Date() } },
  );

  // it may already be read, which is fine, but it must exist and belong to this person
  if (result.matchedCount === 0) {
    const exists = await notifications.countDocuments({ _id: toObjectId(id, "notification id"), userId: toObjectId(user.id) });
    if (!exists) throw new HttpError(404, "Notification not found");
  }
}

export async function markAllRead(user: AuthUser) {
  const notifications = await notificationsCollection();
  await notifications.updateMany({ userId: toObjectId(user.id), readAt: null }, { $set: { readAt: new Date() } });
}

export async function getPreferences(user: AuthUser) {
  const db = await getDb();
  const account = await db.collection("user").findOne({ _id: toObjectId(user.id) });
  return { email: account?.emailNotifications !== false };
}

export async function setPreferences(user: AuthUser, email: boolean) {
  const db = await getDb();
  await db.collection("user").updateOne({ _id: toObjectId(user.id) }, { $set: { emailNotifications: email, updatedAt: new Date() } });
  return { email };
}
