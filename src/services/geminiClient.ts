import { env } from "../config/env";
import { HttpError } from "../utils/httpError";

export type ChatTurn = { role: "user" | "assistant"; text: string };

const responseSchema = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING" },
    dishIds: { type: "ARRAY", items: { type: "STRING" } },
    restaurantSlugs: { type: "ARRAY", items: { type: "STRING" } },
    suggestions: { type: "ARRAY", items: { type: "STRING" } },
    cart: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { dishId: { type: "STRING" }, quantity: { type: "INTEGER" } }, required: ["dishId", "quantity"] },
    },
    availability: {
      type: "OBJECT",
      nullable: true,
      properties: { restaurantSlug: { type: "STRING" }, date: { type: "STRING" }, partySize: { type: "INTEGER" }, time: { type: "STRING", nullable: true } },
      required: ["restaurantSlug", "date", "partySize"],
    },
  },
  required: ["reply", "dishIds", "restaurantSlugs", "suggestions"],
};

export async function generateReply(system: string, turns: ChatTurn[]) {
  if (!env.GEMINI_API_KEY) throw new HttpError(503, "The assistant is not set up yet");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`;
  const response = await fetch(url, {
    method: "POST",
    // the key travels in a header so it never shows up in request logs
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: turns.map((turn) => ({ role: turn.role === "user" ? "user" : "model", parts: [{ text: turn.text }] })),
      generationConfig: { responseMimeType: "application/json", responseSchema },
    }),
    signal: AbortSignal.timeout(25_000),
  }).catch(() => null);

  if (!response?.ok) {
    console.error(`Gemini request failed with status ${response?.status ?? "no response"}`);
    throw response?.status === 429
      ? new HttpError(429, "The assistant is busy, please try again in a minute")
      : new HttpError(502, "The assistant could not answer right now");
  }

  const body = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return body.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
}
