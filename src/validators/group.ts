import { z } from "zod";
import { objectIdSchema } from "./common";
import { lineSchema } from "./order";

export const createGroupSchema = z.object({ restaurantId: objectIdSchema }).strict();
export const groupItemsSchema = z.object({ items: z.array(lineSchema).max(15) }).strict();
export const groupCodeSchema = z.string().regex(/^[A-Z2-9]{8}$/, "That group code is not valid");
