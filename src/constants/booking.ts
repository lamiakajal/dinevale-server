import type { ReservationStatus } from "./statuses";

export const TABLE_AREAS = ["indoor", "outdoor", "bar"] as const;

export const SLOT_MINUTES = [60, 75, 90, 120] as const;

export type OpeningHour = { day: number; closed: boolean; open: string; close: string };

export type BookingSettings = {
  timeZone: string;
  openingHours: OpeningHour[];
  blackoutDates: string[];
  slotMinutes: number;
  bufferMinutes: number;
  maxPartySize: number;
  bookingWindowDays: number;
  cutoffMinutes: number;
  autoConfirm: boolean;
};

// what a restaurant gets until it changes the rules: open every day, 90 minute tables
export function defaultBookingSettings(): BookingSettings {
  return {
    timeZone: "Asia/Dhaka",
    openingHours: Array.from({ length: 7 }, (_, day) => ({ day, closed: false, open: "11:00", close: "22:00" })),
    blackoutDates: [],
    slotMinutes: 90,
    bufferMinutes: 15,
    maxPartySize: 8,
    bookingWindowDays: 30,
    cutoffMinutes: 120,
    autoConfirm: false,
  };
}

// a new slot may start every half hour
export const SLOT_GRID_MINUTES = 30;

// a table is held in blocks of this length, a booking holds as many blocks as it needs
export const LOCK_CELL_MINUTES = 15;

// this many guests or more always wait for the restaurant to confirm by hand
export const LARGE_PARTY_SIZE = 7;

export function nextReservationStatuses(status: ReservationStatus): ReservationStatus[] {
  switch (status) {
    case "pending":
      return ["confirmed", "declined"];
    case "confirmed":
      return ["seated", "no_show", "cancelled"];
    case "seated":
      return ["completed"];
    default:
      return [];
  }
}

export const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = ["pending", "confirmed", "seated"];
