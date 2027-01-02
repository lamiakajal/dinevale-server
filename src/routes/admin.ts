import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { requireRole } from "../middleware/requireRole";
import { deleteMenuItemAsAdmin, listMenuItemsForAdmin, setMenuItemStatus } from "../services/adminMenuService";
import { getRequestUser } from "../utils/requestUser";
import { adminMenuQuerySchema, setStatusSchema } from "../validators/menu";
import { getUserDetails, listUsers, setUserBlocked } from "../services/adminUserService";
import { adminUsersQuerySchema, blockUserSchema, pageQuerySchema } from "../validators/admin";
import { listAuditLogs } from "../services/auditService";
import { listTransactions } from "../services/adminTransactionService";
import { deleteReviewAsAdmin } from "../services/reviewService";
import { getAdminAnalytics } from "../services/adminAnalyticsService";
import { analyticsQuerySchema } from "../validators/analytics";
import { getAdminStats } from "../services/adminStatsService";
import { decideRestaurant, listRestaurantsForAdmin } from "../services/adminRestaurantService";
import { adminRestaurantsQuerySchema, restaurantActionSchema } from "../validators/admin";

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole("admin"));

adminRouter.get("/menu", async (req, res) => {
  const query = adminMenuQuerySchema.parse(req.query);
  res.json(await listMenuItemsForAdmin(query));
});

adminRouter.patch("/menu/:id/status", async (req, res) => {
  const { status } = setStatusSchema.parse(req.body);
  res.json({ item: await setMenuItemStatus(getRequestUser(req), req.params.id, status) });
});

adminRouter.delete("/menu/:id", async (req, res) => {
  await deleteMenuItemAsAdmin(getRequestUser(req), req.params.id);
  res.status(204).end();
});

adminRouter.get("/users", async (req, res) => {
  const query = adminUsersQuerySchema.parse(req.query);
  res.json(await listUsers(query));
});

adminRouter.get("/users/:id", async (req, res) => {
  res.json(await getUserDetails(req.params.id));
});

adminRouter.patch("/users/:id/block", async (req, res) => {
  const { blocked } = blockUserSchema.parse(req.body);
  res.json({ user: await setUserBlocked(getRequestUser(req), req.params.id, blocked) });
});

adminRouter.get("/stats", async (_req, res) => {
  res.json({ stats: await getAdminStats() });
});

adminRouter.get("/audit", async (req, res) => {
  const { page, limit } = pageQuerySchema.parse(req.query);
  res.json(await listAuditLogs(page, limit));
});

// payments are read only for admins, there is no route that changes a transaction
adminRouter.get("/transactions", async (req, res) => {
  const { page, limit } = pageQuerySchema.parse(req.query);
  res.json(await listTransactions(page, limit));
});

adminRouter.delete("/reviews/:id", async (req, res) => {
  await deleteReviewAsAdmin(getRequestUser(req), req.params.id);
  res.status(204).end();
});

adminRouter.get("/analytics", async (req, res) => {
  const { range } = analyticsQuerySchema.parse(req.query);
  res.json(await getAdminAnalytics(range));
});

adminRouter.get("/restaurants", async (req, res) => {
  res.json(await listRestaurantsForAdmin(adminRestaurantsQuerySchema.parse(req.query)));
});

adminRouter.patch("/restaurants/:id", async (req, res) => {
  const { action } = restaurantActionSchema.parse(req.body);
  res.json({ restaurant: await decideRestaurant(getRequestUser(req), req.params.id, action) });
});
