import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { writeLimiter } from "../middleware/rateLimit";
import { requireRole } from "../middleware/requireRole";
import { cancelMyReservation, createReservation, getMyReservation, listMyReservations } from "../services/reservationService";
import { getRequestUser } from "../utils/requestUser";
import { createReservationSchema, reservationListQuerySchema } from "../validators/reservation";

export const reservationsRouter = Router();

reservationsRouter.use(authenticate, requireRole("customer"));

reservationsRouter.post("/", writeLimiter, async (req, res) => {
  const input = createReservationSchema.parse(req.body);
  res.status(201).json({ reservation: await createReservation(getRequestUser(req), input) });
});

reservationsRouter.get("/mine", async (req, res) => {
  const query = reservationListQuerySchema.parse(req.query);
  res.json(await listMyReservations(getRequestUser(req), query));
});

reservationsRouter.get("/:id", async (req, res) => {
  res.json({ reservation: await getMyReservation(getRequestUser(req), req.params.id) });
});

reservationsRouter.patch("/:id/cancel", async (req, res) => {
  res.json({ reservation: await cancelMyReservation(getRequestUser(req), req.params.id) });
});
