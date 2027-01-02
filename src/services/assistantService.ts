import { availabilityQuerySchema } from "../validators/reservation";
import type { AssistantRequest } from "../validators/assistant";
import { buildCartProposal } from "./assistantActions";
import { buildSystemPrompt, loadCatalog } from "./assistantContext";
import { parseModelReply, pickKnown, type ModelReply } from "./assistantReply";
import { generateReply } from "./geminiClient";
import { getRestaurantAvailability } from "./reservationService";

// the free times come from the booking engine, not from the model
async function lookUpTimes(request: NonNullable<ModelReply["availability"]>) {
  const query = availabilityQuerySchema.safeParse({ date: request.date, partySize: request.partySize });
  if (!query.success) return null;

  try {
    const day = await getRestaurantAvailability(request.restaurantSlug, query.data);
    const times = "slots" in day ? (day.slots ?? []).filter((slot) => slot.available).map((slot) => slot.time) : [];
    // a time is only offered for booking when the engine says it is free
    const time = request.time && times.includes(request.time) ? request.time : null;
    return { restaurantSlug: request.restaurantSlug, ...query.data, times: times.slice(0, 8), time };
  } catch {
    // unknown restaurant or no table bookings there
    return null;
  }
}

export async function askAssistant({ messages }: AssistantRequest) {
  const catalog = await loadCatalog();
  const text = await generateReply(buildSystemPrompt(catalog), messages);
  const answer = parseModelReply(text);

  if (!answer) {
    return { reply: "Sorry, I could not work that out. Please try asking in another way.", dishes: [], restaurants: [], suggestions: [], availability: null, cart: null };
  }

  const availability = answer.availability ? await lookUpTimes(answer.availability) : null;

  return {
    reply: answer.reply,
    dishes: pickKnown(answer.dishIds, catalog.dishes, (dish) => dish.id).map((dish) => ({
      id: dish.id,
      name: dish.itemName,
      price: dish.price,
      image: dish.image,
      rating: dish.avgRating,
      reviewCount: dish.reviewCount,
      restaurantName: dish.restaurant.name,
    })),
    restaurants: pickKnown(answer.restaurantSlugs, catalog.restaurants, (place) => place.slug).map((place) => ({
      slug: place.slug,
      name: place.name,
      image: place.cover,
      area: place.area,
      rating: place.rating,
      reviewCount: place.reviewCount,
    })),
    suggestions: answer.suggestions.slice(0, 3),
    availability,
    cart: buildCartProposal(answer.cart, catalog.dishes),
  };
}
