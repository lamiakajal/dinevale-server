import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { requireRole } from "../middleware/requireRole";
import { createRestaurant, getMyRestaurant, updateMyRestaurant } from "../services/restaurantService";
import { getRequestUser } from "../utils/requestUser";
import { createRestaurantSchema, updateRestaurantSchema } from "../validators/restaurant";
import { getVendorOrder, listVendorOrders, updateOrderStatus } from "../services/vendorOrderService";
import { orderListQuerySchema, vendorStatusSchema } from "../validators/order";
import { getBookingSettings, saveBookingSettings } from "../services/bookingSettingsService";
import { createTable, deleteTable, listTables, updateTable } from "../services/tableService";
import { listVendorReservations, updateReservationStatus } from "../services/vendorReservationService";
import { reservationStatusSchema, vendorReservationQuerySchema } from "../validators/reservation";
import { listVendorReviews } from "../services/reviewService";
import { getVendorAnalytics } from "../services/vendorAnalyticsService";
import { analyticsQuerySchema } from "../validators/analytics";
import { reviewListQuerySchema } from "../validators/review";
import { bookingSettingsSchema, createTableSchema, updateTableSchema } from "../validators/booking";
import { createMenuItem, deleteMyMenuItem, getMyMenuItem, listMyMenuItems, updateMyMenuItem } from "../services/menuService";
import { createMenuItemSchema, updateMenuItemSchema } from "../validators/menu";

export const vendorRouter = Router();

vendorRouter.use(authenticate, requireRole("vendor"));

vendorRouter.get("/restaurant", async (req, res) => {
  res.json({ restaurant: await getMyRestaurant(getRequestUser(req)) });
});

vendorRouter.post("/restaurant", async (req, res) => {
  const input = createRestaurantSchema.parse(req.body);
  res.status(201).json({ restaurant: await createRestaurant(getRequestUser(req), input) });
});

vendorRouter.patch("/restaurant", async (req, res) => {
  const changes = updateRestaurantSchema.parse(req.body);
  res.json({ restaurant: await updateMyRestaurant(getRequestUser(req), changes) });
});

vendorRouter.get("/menu", async (req, res) => {
  res.json({ items: await listMyMenuItems(getRequestUser(req)) });
});

vendorRouter.post("/menu", async (req, res) => {
  const input = createMenuItemSchema.parse(req.body);
  res.status(201).json({ item: await createMenuItem(getRequestUser(req), input) });
});

vendorRouter.get("/menu/:id", async (req, res) => {
  res.json({ item: await getMyMenuItem(getRequestUser(req), req.params.id) });
});

vendorRouter.patch("/menu/:id", async (req, res) => {
  const changes = updateMenuItemSchema.parse(req.body);
  res.json({ item: await updateMyMenuItem(getRequestUser(req), req.params.id, changes) });
});

vendorRouter.delete("/menu/:id", async (req, res) => {
  await deleteMyMenuItem(getRequestUser(req), req.params.id);
  res.status(204).end();
});

vendorRouter.get("/orders", async (req, res) => {
  const query = orderListQuerySchema.parse(req.query);
  res.json(await listVendorOrders(getRequestUser(req), query));
});

vendorRouter.get("/orders/:id", async (req, res) => {
  res.json({ order: await getVendorOrder(getRequestUser(req), req.params.id) });
});

vendorRouter.patch("/orders/:id/status", async (req, res) => {
  const { status } = vendorStatusSchema.parse(req.body);
  res.json({ order: await updateOrderStatus(getRequestUser(req), req.params.id, status) });
});

vendorRouter.get("/booking-settings", async (req, res) => {
  res.json({ settings: await getBookingSettings(getRequestUser(req)) });
});

vendorRouter.put("/booking-settings", async (req, res) => {
  const input = bookingSettingsSchema.parse(req.body);
  res.json({ settings: await saveBookingSettings(getRequestUser(req), input) });
});

vendorRouter.get("/tables", async (req, res) => {
  res.json({ tables: await listTables(getRequestUser(req)) });
});

vendorRouter.post("/tables", async (req, res) => {
  const input = createTableSchema.parse(req.body);
  res.status(201).json({ table: await createTable(getRequestUser(req), input) });
});

vendorRouter.patch("/tables/:id", async (req, res) => {
  const changes = updateTableSchema.parse(req.body);
  res.json({ table: await updateTable(getRequestUser(req), req.params.id, changes) });
});

vendorRouter.delete("/tables/:id", async (req, res) => {
  await deleteTable(getRequestUser(req), req.params.id);
  res.status(204).end();
});

vendorRouter.get("/reservations", async (req, res) => {
  const query = vendorReservationQuerySchema.parse(req.query);
  res.json(await listVendorReservations(getRequestUser(req), query));
});

vendorRouter.patch("/reservations/:id/status", async (req, res) => {
  const { status } = reservationStatusSchema.parse(req.body);
  res.json({ reservation: await updateReservationStatus(getRequestUser(req), req.params.id, status) });
});

vendorRouter.get("/reviews", async (req, res) => {
  const query = reviewListQuerySchema.parse(req.query);
  res.json(await listVendorReviews(getRequestUser(req), query));
});

vendorRouter.get("/analytics", async (req, res) => {
  const { range } = analyticsQuerySchema.parse(req.query);
  res.json(await getVendorAnalytics(getRequestUser(req), range));
});
