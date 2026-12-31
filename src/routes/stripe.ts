import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { writeLimiter } from "../middleware/rateLimit";
import { requireRole } from "../middleware/requireRole";
import { createCheckoutSession, createPortalSession, getSubscriptionStatus } from "../services/subscriptionService";
import { getRequestUser } from "../utils/requestUser";

export const stripeRouter = Router();

stripeRouter.use(authenticate, requireRole("vendor"));

stripeRouter.get("/status", async (req, res) => {
  res.json(await getSubscriptionStatus(getRequestUser(req)));
});

stripeRouter.post("/checkout", writeLimiter, async (req, res) => {
  res.json(await createCheckoutSession(getRequestUser(req)));
});

stripeRouter.post("/portal", writeLimiter, async (req, res) => {
  res.json(await createPortalSession(getRequestUser(req)));
});
