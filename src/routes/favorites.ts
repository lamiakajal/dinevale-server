import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { writeLimiter } from "../middleware/rateLimit";
import { requireRole } from "../middleware/requireRole";
import {
  addFavorite,
  getFavoriteIds,
  listFavoriteItems,
  listFavoriteRestaurants,
  removeFavorite,
} from "../services/favoriteService";
import { getRequestUser } from "../utils/requestUser";
import { addFavoriteSchema, favoriteListQuerySchema, favoriteTargetSchema } from "../validators/favorite";

export const favoritesRouter = Router();

favoritesRouter.use(authenticate, requireRole("customer"));

favoritesRouter.get("/ids", async (req, res) => {
  res.json(await getFavoriteIds(getRequestUser(req)));
});

favoritesRouter.get("/items", async (req, res) => {
  const query = favoriteListQuerySchema.parse(req.query);
  res.json(await listFavoriteItems(getRequestUser(req), query));
});

favoritesRouter.get("/restaurants", async (req, res) => {
  const query = favoriteListQuerySchema.parse(req.query);
  res.json(await listFavoriteRestaurants(getRequestUser(req), query));
});

favoritesRouter.post("/", writeLimiter, async (req, res) => {
  const input = addFavoriteSchema.parse(req.body);
  await addFavorite(getRequestUser(req), input);
  res.status(204).end();
});

favoritesRouter.delete("/:targetType/:id", writeLimiter, async (req, res) => {
  const targetType = favoriteTargetSchema.parse(req.params.targetType);
  await removeFavorite(getRequestUser(req), targetType, String(req.params.id));
  res.status(204).end();
});
