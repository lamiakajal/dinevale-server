import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { requireRole } from "../middleware/requireRole";
import { logAction } from "../services/auditService";
import { createEntry, listEntries, updateEntry } from "../services/catalogService";
import type { CatalogName } from "../types/catalog";
import { getRequestUser } from "../utils/requestUser";
import { createCatalogSchema, updateCatalogSchema } from "../validators/catalog";

export function createCatalogRouter(name: CatalogName) {
  const router = Router();

  // public list, only entries the admin has not hidden
  router.get("/", async (_req, res) => {
    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    res.json({ items: await listEntries(name, true) });
  });

  router.get("/all", authenticate, requireRole("admin"), async (_req, res) => {
    res.json({ items: await listEntries(name, false) });
  });

  router.post("/", authenticate, requireRole("admin"), async (req, res) => {
    const input = createCatalogSchema.parse(req.body);
    const item = await createEntry(name, input);
    await logAction(getRequestUser(req), `${name}.created`, name === "categories" ? "category" : "cuisine", item.id, { name: item.name });
    res.status(201).json({ item });
  });

  router.patch("/:id", authenticate, requireRole("admin"), async (req, res) => {
    const changes = updateCatalogSchema.parse(req.body);
    const item = await updateEntry(name, String(req.params.id), changes);
    await logAction(getRequestUser(req), `${name}.updated`, name === "categories" ? "category" : "cuisine", item.id, changes);
    res.json({ item });
  });

  return router;
}
