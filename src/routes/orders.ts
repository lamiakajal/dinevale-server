import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { writeLimiter } from "../middleware/rateLimit";
import { requireRole } from "../middleware/requireRole";
import { cancelMyOrder, createOrder, getMyOrder, listMyOrders } from "../services/orderService";
import { cardPaymentsReady, startOrderPayment } from "../services/orderPaymentService";
import { getRequestUser } from "../utils/requestUser";
import { createOrderSchema, orderListQuerySchema } from "../validators/order";

export const ordersRouter = Router();

ordersRouter.use(authenticate, requireRole("customer"));

ordersRouter.post("/", writeLimiter, async (req, res) => {
  const input = createOrderSchema.parse(req.body);
  res.status(201).json({ order: await createOrder(getRequestUser(req), input) });
});

ordersRouter.get("/payment-options", (_req, res) => {
  res.json({ card: cardPaymentsReady() });
});

ordersRouter.post("/:id/pay", writeLimiter, async (req, res) => {
  res.json(await startOrderPayment(getRequestUser(req), String(req.params.id)));
});

ordersRouter.get("/mine", async (req, res) => {
  const query = orderListQuerySchema.parse(req.query);
  res.json(await listMyOrders(getRequestUser(req), query));
});

ordersRouter.get("/:id", async (req, res) => {
  res.json({ order: await getMyOrder(getRequestUser(req), req.params.id) });
});

ordersRouter.patch("/:id/cancel", async (req, res) => {
  res.json({ order: await cancelMyOrder(getRequestUser(req), req.params.id) });
});
