import { z } from "zod";

const list = z.array(z.string()).catch([]);

const replySchema = z.object({
  reply: z.string().trim().min(1),
  dishIds: list,
  restaurantSlugs: list,
  suggestions: list,
  availability: z
    .object({ restaurantSlug: z.string(), date: z.string(), partySize: z.number(), time: z.string().nullish() })
    .nullish()
    .catch(null),
  cart: z.array(z.object({ dishId: z.string(), quantity: z.number() })).catch([]),
});

export type ModelReply = z.infer<typeof replySchema>;

export function parseModelReply(text: string): ModelReply | null {
  try {
    const result = replySchema.safeParse(JSON.parse(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

// cards are built from database rows only, so an id the model made up simply disappears
export function pickKnown<T>(wanted: string[], rows: T[], keyOf: (row: T) => string, max = 4): T[] {
  const byKey = new Map(rows.map((row) => [keyOf(row), row]));
  return [...new Set(wanted)].flatMap((key) => byKey.get(key) ?? []).slice(0, max);
}
