import { z } from "zod";

export const notificationListQuerySchema = z.object({
  unread: z.enum(["true"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(15),
});

export const notificationPreferencesSchema = z.object({ email: z.boolean() }).strict();

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
