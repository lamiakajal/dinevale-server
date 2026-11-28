export const MENU_ITEM_STATUSES = ["pending", "approved", "rejected", "inactive"] as const;

export const ORDER_STATUSES = [
  "pending",
  "accepted",
  "preparing",
  "out_for_delivery",
  "delivered",
  "rejected",
  "cancelled",
] as const;

export const RESERVATION_STATUSES = [
  "pending",
  "confirmed",
  "seated",
  "completed",
  "declined",
  "cancelled",
  "no_show",
] as const;

export type MenuItemStatus = (typeof MENU_ITEM_STATUSES)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];
