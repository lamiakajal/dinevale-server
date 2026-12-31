import { Router } from "express";
import { publicLimiter } from "../middleware/rateLimit";
import { getMenuItemDetails, searchMenu } from "../services/publicMenuService";
import { listItemReviews } from "../services/reviewService";
import { reviewListQuerySchema } from "../validators/review";
import { menuSearchSchema } from "../validators/publicMenu";

export const menuRouter = Router();

menuRouter.use(publicLimiter);

menuRouter.get("/", async (req, res) => {
  const query = menuSearchSchema.parse(req.query);
  res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
  res.json(await searchMenu(query));
});

menuRouter.get("/:id", async (req, res) => {
  res.json(await getMenuItemDetails(req.params.id));
});

menuRouter.get("/:id/reviews", async (req, res) => {
  const query = reviewListQuerySchema.parse(req.query);
  res.json(await listItemReviews(req.params.id, query));
});
