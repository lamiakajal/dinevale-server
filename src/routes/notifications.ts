import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { writeLimiter } from "../middleware/rateLimit";
import {
  countUnread,
  getPreferences,
  listNotifications,
  markAllRead,
  markRead,
  setPreferences,
} from "../services/notificationService";
import { getRequestUser } from "../utils/requestUser";
import { notificationListQuerySchema, notificationPreferencesSchema } from "../validators/notification";

export const notificationsRouter = Router();

// every signed in role has notifications
notificationsRouter.use(authenticate);

notificationsRouter.get("/", async (req, res) => {
  const query = notificationListQuerySchema.parse(req.query);
  res.json(await listNotifications(getRequestUser(req), query));
});

notificationsRouter.get("/unread-count", async (req, res) => {
  res.json(await countUnread(getRequestUser(req)));
});

notificationsRouter.get("/preferences", async (req, res) => {
  res.json(await getPreferences(getRequestUser(req)));
});

notificationsRouter.patch("/preferences", writeLimiter, async (req, res) => {
  const { email } = notificationPreferencesSchema.parse(req.body);
  res.json(await setPreferences(getRequestUser(req), email));
});

notificationsRouter.post("/read-all", writeLimiter, async (req, res) => {
  await markAllRead(getRequestUser(req));
  res.status(204).end();
});

notificationsRouter.patch("/:id/read", writeLimiter, async (req, res) => {
  await markRead(getRequestUser(req), String(req.params.id));
  res.status(204).end();
});
