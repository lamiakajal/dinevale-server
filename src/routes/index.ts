import { Router } from "express";

import { createCatalogRouter } from "./catalog";
import { favoritesRouter } from "./favorites";
import { groupRouter } from "./group";
import { healthRouter } from "./health";
import { meRouter } from "./me";
import { adminRouter } from "./admin";
import { aiRouter } from "./ai";
import { menuRouter } from "./menu";
import { notificationsRouter } from "./notifications";
import { ordersRouter } from "./orders";
import { reservationsRouter } from "./reservations";
import { reviewsRouter } from "./reviews";
import { restaurantsRouter } from "./restaurants";
import { stripeRouter } from "./stripe";
import { vendorRouter } from "./vendor";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/me", meRouter);
apiRouter.use("/categories", createCatalogRouter("categories"));
apiRouter.use("/cuisines", createCatalogRouter("cuisines"));
apiRouter.use("/favorites", favoritesRouter);
apiRouter.use("/group", groupRouter);
apiRouter.use("/menu", menuRouter);
apiRouter.use("/notifications", notificationsRouter);
apiRouter.use("/orders", ordersRouter);
apiRouter.use("/reservations", reservationsRouter);
apiRouter.use("/reviews", reviewsRouter);
apiRouter.use("/restaurants", restaurantsRouter);
apiRouter.use("/stripe", stripeRouter);
apiRouter.use("/vendor", vendorRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/ai", aiRouter);
