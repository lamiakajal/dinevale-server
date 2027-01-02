import { describe, expect, it } from "vitest";
import { floorTables } from "../services/floorPlan";
import { createReservationSchema } from "../validators/reservation";

const tables = [
  { id: "a", name: "T1", capacity: 2, area: "indoor" },
  { id: "b", name: "T2", capacity: 4, area: "indoor" },
  { id: "c", name: "T3", capacity: 6, area: "bar" },
];

describe("floor plan", () => {
  it("marks tables as free, taken or too small for the party", () => {
    expect(floorTables(tables, new Set(["b"]), 4).map((table) => table.state)).toEqual(["small", "free", "taken"]);
  });

  it("lets a booking name one table", () => {
    const booking = { restaurantId: "a".repeat(24), date: "2027-02-01", time: "19:00", partySize: 2, phone: "01700000000" };
    expect(createReservationSchema.safeParse({ ...booking, tableId: "b".repeat(24) }).success).toBe(true);
    expect(createReservationSchema.safeParse({ ...booking, tableId: "nope" }).success).toBe(false);
  });
});
