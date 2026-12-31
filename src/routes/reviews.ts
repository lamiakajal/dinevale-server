import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { writeLimiter } from "../middleware/rateLimit";
import { requireRole } from "../middleware/requireRole";
import { createReviews, getOrderReviews } from "../services/reviewService";
import { getRequestUser } from "../utils/requestUser";
import { createReviewsSchema } from "../validators/review";

export const reviewsRouter = Router();

reviewsRouter.use(authenticate, requireRole("customer"));

reviewsRouter.post("/", writeLimiter, async (req, res) => {
  const input = createReviewsSchema.parse(req.body);
  res.status(201).json(await createReviews(getRequestUser(req), input));
});

// what the customer already rated in an order, so the form can hide it
reviewsRouter.get("/order/:orderId", async (req, res) => {
  res.json({ reviews: await getOrderReviews(getRequestUser(req), req.params.orderId) });
});
