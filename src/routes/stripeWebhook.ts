import express, { Router } from "express";
import type Stripe from "stripe";
import { env } from "../config/env";
import { getStripe } from "../services/stripe";
import { handleStripeEvent } from "../services/stripeWebhookService";
import { HttpError } from "../utils/httpError";

export const stripeWebhookRouter = Router();

// Premium is switched on only here, after Stripe's signed event, never from a redirect
stripeWebhookRouter.post("/", express.raw({ type: "application/json" }), async (req, res) => {
  if (!env.STRIPE_WEBHOOK_SECRET) throw new HttpError(503, "Payments are not set up yet");

  const signature = req.headers["stripe-signature"];
  if (typeof signature !== "string") throw new HttpError(400, "The signature is missing");

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(req.body, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new HttpError(400, "The signature is invalid");
  }

  await handleStripeEvent(event);
  res.json({ received: true });
});
