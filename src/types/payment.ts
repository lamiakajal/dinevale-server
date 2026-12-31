import type { ObjectId } from "mongodb";

export type TransactionDoc = {
  vendorId: ObjectId;
  plan: "premium";
  amount: number;
  currency: string;
  status: "paid" | "failed";
  stripeInvoiceId: string;
  stripeSubscriptionId: string;
  stripeEventId: string;
  createdAt: Date;
};
