import { Router } from "express";
import { publicLimiter } from "../middleware/rateLimit";
import { getRestaurantBySlug, listRestaurants } from "../services/publicRestaurantService";
import { restaurantSearchSchema } from "../validators/publicRestaurant";
import { getRestaurantAvailability } from "../services/reservationService";
import { getFloorPlan } from "../services/floorPlanService";
import { availabilityQuerySchema, floorQuerySchema } from "../validators/reservation";
import { listRestaurantReviews } from "../services/reviewService";
import { reviewListQuerySchema } from "../validators/review";

export const restaurantsRouter = Router();

restaurantsRouter.use(publicLimiter);

restaurantsRouter.get("/", async (req, res) => {
  const query = restaurantSearchSchema.parse(req.query);
  res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
  res.json(await listRestaurants(query));
});

restaurantsRouter.get("/:slug", async (req, res) => {
  res.json(await getRestaurantBySlug(req.params.slug));
});

restaurantsRouter.get("/:slug/availability", async (req, res) => {
  const query = availabilityQuerySchema.parse(req.query);
  res.json(await getRestaurantAvailability(req.params.slug, query));
});

restaurantsRouter.get("/:slug/floor", async (req, res) => {
  res.json(await getFloorPlan(req.params.slug, floorQuerySchema.parse(req.query)));
});

restaurantsRouter.get("/:slug/reviews", async (req, res) => {
  const query = reviewListQuerySchema.parse(req.query);
  res.json(await listRestaurantReviews(req.params.slug, query));
});
