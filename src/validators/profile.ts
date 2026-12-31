import { z } from "zod";

// strict, so a body that includes role or any other field is rejected.
// null means "remove it", a missing field means "leave it as it is".
export const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    image: z.string().url().max(500).nullable().optional(),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d][\d\s-]{6,19}$/, "Enter a valid phone number")
      .nullable()
      .optional(),
    savedAddress: z.string().trim().min(8, "The address is too short").max(200).nullable().optional(),
  })
  .strict();

export type ProfileInput = z.infer<typeof profileSchema>;
