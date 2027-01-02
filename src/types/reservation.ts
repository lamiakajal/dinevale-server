import type { OrderLine } from "./order";
import type { ObjectId } from "mongodb";
import type { ReservationStatus } from "../constants/statuses";
import type { TableArea } from "./booking";

export type ReservationDoc = {
  preorder?: OrderLine[];
  preorderTotal?: number;
  restaurantId: ObjectId;
  vendorId: ObjectId;
  customerId: ObjectId;
  tableId: ObjectId;
  tableName: string;
  startAt: Date;
  endAt: Date;
  partySize: number;
  seating: TableArea;
  phone: string;
  notes: string;
  status: ReservationStatus;
  statusHistory: { status: ReservationStatus; at: Date; by: "customer" | "vendor" }[];
  timeZone: string;
  createdAt: Date;
  updatedAt: Date;
};

// one row for each block of time a table is taken, a unique index stops two bookings sharing a block
export type TableLockDoc = {
  tableId: ObjectId;
  cell: Date;
  reservationId: ObjectId;
};
