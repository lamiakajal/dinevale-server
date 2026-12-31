import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { notFound } from "./middleware/notFound";
import { stripeWebhookRouter } from "./routes/stripeWebhook";
import { apiRouter } from "./routes";

const app = express();

// the app sits behind the Vercel proxy, so client addresses come from the forwarded header
app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({ origin: env.clientOrigins, credentials: true }));
// the Stripe webhook needs the raw body to check the signature, so it comes before express.json()
app.use("/api/stripe/webhook", stripeWebhookRouter);
app.use(express.json());

app.use("/api", apiRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
