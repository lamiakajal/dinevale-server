import type { ObjectId } from "mongodb";
import type { OrderStatus } from "../constants/statuses";

export type OrderMode = "delivery" | "pickup" | "dine-in";

export type OrderLine = {
  itemId: ObjectId;
  name: string;
  image: string | null;
  variant: string | null;
  addOns: { name: string; price: number }[];
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

export type StatusEntry = {
  status: OrderStatus;
  at: Date;
  by: "customer" | "vendor";
};

export type OrderDoc = {
  customerId: ObjectId;
  restaurantId: ObjectId;
  vendorId: ObjectId;
  items: OrderLine[];
  mode: OrderMode;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  scheduledFor: Date;
  deliveryAddress: string | null;
  phone: string;
  tableName?: string | null;
  pointsUsed?: number;
  paymentMethod?: "cash" | "card";
  paymentStatus?: "unpaid" | "paid" | "refunded" | "refund_due";
  paymentIntentId?: string;
  note: string;
  status: OrderStatus;
  statusHistory: StatusEntry[];
  createdAt: Date;
  updatedAt: Date;
};
