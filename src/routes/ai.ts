import { Router } from "express";
import { assistantLimiter } from "../middleware/rateLimit";
import { askAssistant } from "../services/assistantService";
import { assistantRequestSchema } from "../validators/assistant";

export const aiRouter = Router();

// open to visitors, so it has its own tight limit
aiRouter.post("/assistant", assistantLimiter, async (req, res) => {
  const body = assistantRequestSchema.parse(req.body);
  res.json(await askAssistant(body));
});
