import { Router } from "express";
import { getDb } from "../db/client";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  res.json({ status: "ok" });
});

healthRouter.get("/db", async (_req, res) => {
  const db = await getDb();
  await db.command({ ping: 1 });
  res.json({ status: "ok", database: "connected" });
});
