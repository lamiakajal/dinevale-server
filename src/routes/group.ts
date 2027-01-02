import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { writeLimiter } from "../middleware/rateLimit";
import { requireRole } from "../middleware/requireRole";
import { closeGroup, createGroup, getGroup, saveMyItems } from "../services/groupService";
import { getRequestUser } from "../utils/requestUser";
import { createGroupSchema, groupCodeSchema, groupItemsSchema } from "../validators/group";

export const groupRouter = Router();

groupRouter.use(authenticate, requireRole("customer"));

groupRouter.post("/", writeLimiter, async (req, res) => {
  const { restaurantId } = createGroupSchema.parse(req.body);
  res.status(201).json(await createGroup(getRequestUser(req), restaurantId));
});

groupRouter.get("/:code", async (req, res) => {
  res.json({ group: await getGroup(getRequestUser(req), groupCodeSchema.parse(req.params.code)) });
});

groupRouter.put("/:code/mine", async (req, res) => {
  const { items } = groupItemsSchema.parse(req.body);
  res.json({ group: await saveMyItems(getRequestUser(req), groupCodeSchema.parse(req.params.code), items) });
});

groupRouter.post("/:code/close", async (req, res) => {
  res.json({ group: await closeGroup(getRequestUser(req), groupCodeSchema.parse(req.params.code)) });
});
