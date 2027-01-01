import { z } from "zod";

const message = z
  .object({
    role: z.enum(["user", "assistant"]),
    text: z.string().trim().min(1).max(600),
  })
  .strict();

export const assistantRequestSchema = z
  .object({
    // only the last few turns are sent, which keeps each call small
    messages: z.array(message).min(1).max(10),
  })
  .strict()
  .refine((body) => body.messages.at(-1)?.role === "user", { message: "The last message must be from the visitor" });

export type AssistantRequest = z.infer<typeof assistantRequestSchema>;
