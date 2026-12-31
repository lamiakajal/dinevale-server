import type { ObjectId } from "mongodb";
import type { TABLE_AREAS } from "../constants/booking";
import type { BookingSettings } from "../constants/booking";

export type TableArea = (typeof TABLE_AREAS)[number];

export type BookingSettingsDoc = BookingSettings & {
  restaurantId: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type TableDoc = {
  restaurantId: ObjectId;
  vendorId: ObjectId;
  name: string;
  capacity: number;
  area: TableArea;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};
