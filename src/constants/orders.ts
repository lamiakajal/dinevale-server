import type { OrderStatus } from "./statuses";

export const DELIVERY_FEE = 2.5;
export const MIN_LEAD_MINUTES = 20;
export const MAX_DAYS_AHEAD = 14;
export const DUPLICATE_WINDOW_MINUTES = 30;

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = ["pending", "accepted", "preparing", "out_for_delivery"];

// the next steps a restaurant can take, pickup orders skip the delivery step
export function allowedNextStatuses(status: OrderStatus, mode: "delivery" | "pickup" | "dine-in"): OrderStatus[] {
  switch (status) {
    case "pending":
      return ["accepted", "rejected"];
    case "accepted":
      return ["preparing"];
    case "preparing":
      return mode === "delivery" ? ["out_for_delivery"] : ["delivered"];
    case "out_for_delivery":
      return ["delivered"];
    default:
      return [];
  }
}
