import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { notFound } from "./middleware/notFound";
import { healthRouter } from "./routes/health";

const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientOrigins, credentials: true }));
// the Stripe webhook route goes above this line, it needs the raw body
app.use(express.json());

app.use("/api/health", healthRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
