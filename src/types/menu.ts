import type { ObjectId } from "mongodb";
import type { DIETARY_TAGS } from "../constants/menu";
import type { MenuItemStatus } from "../constants/statuses";

export type DietaryTag = (typeof DIETARY_TAGS)[number];

export type PricedOption = { name: string; price: number };

export type MenuItemDoc = {
  restaurantId: ObjectId;
  vendorId: ObjectId;
  itemName: string;
  categoryId: ObjectId;
  cuisineId: ObjectId;
  description: string;
  price: number;
  location: string;
  images: string[];
  variants: PricedOption[];
  addOns: PricedOption[];
  dietaryTags: DietaryTag[];
  prepTimeMinutes: number | null;
  status: MenuItemStatus;
  isAvailable: boolean;
  avgRating: number;
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
};
