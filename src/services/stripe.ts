import Stripe from "stripe";
import { env } from "../config/env";
import { HttpError } from "../utils/httpError";

let client: Stripe | undefined;

// the secret key stays on the server, and the API still starts without it
export function getStripe() {
  if (!env.STRIPE_SECRET_KEY) {
    throw new HttpError(503, "Payments are not set up yet");
  }

  client ??= new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}
