import type { ObjectId } from "mongodb";
import type { SERVICE_MODES } from "../constants/menu";

export type ServiceMode = (typeof SERVICE_MODES)[number];

export type RestaurantDoc = {
  ownerId: ObjectId;
  name: string;
  slug: string;
  description: string;
  cuisineIds: ObjectId[];
  logo: string | null;
  cover: string | null;
  area: string;
  city: string;
  serviceModes: ServiceMode[];
  isActive: boolean;
  // missing on older records, which count as approved
  approval?: "pending" | "approved" | "rejected";
  isVerified: boolean;
  avgRating?: number;
  reviewCount?: number;
  // set while the owner has an active Premium plan, empty otherwise
  premiumUntil?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
