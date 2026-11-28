import express from "express";
import cors from "cors";
import helmet from "helmet";

const allowedOrigins = (process.env.CLIENT_URL ?? "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim());

const app = express();

app.use(helmet());
app.use(cors({ origin: allowedOrigins, credentials: true }));
// the Stripe webhook route goes above this line, it needs the raw body
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use((_req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(err);
    res.status(500).json({ message: "Something went wrong" });
  },
);

export default app;
