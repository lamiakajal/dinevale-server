import { describe, expect, it } from "vitest";
import { LOCK_CELL_MINUTES } from "../constants/booking";
import { cellsFor } from "../services/tableLocks";

describe("cellsFor", () => {
  const start = new Date("2026-12-20T13:00:00.000Z");
  const MINUTE = 60_000;

  it("holds a 90 minute table and a 15 minute gap as seven blocks", () => {
    expect(cellsFor(start, 105)).toHaveLength(7);
  });

  it("starts at the booking time and moves in equal steps", () => {
    const cells = cellsFor(start, 60);

    expect(cells[0].getTime()).toBe(start.getTime());
    expect(cells[1].getTime() - cells[0].getTime()).toBe(LOCK_CELL_MINUTES * MINUTE);
  });

  it("rounds up, so a gap that is not a whole block still protects the next guests", () => {
    // 75 minutes plus 10 minutes is 85, which needs six blocks of 15
    expect(cellsFor(start, 85)).toHaveLength(6);
  });

  it("lets a booking that starts right after the hold share no block", () => {
    const first = cellsFor(start, 105).map((cell) => cell.getTime());
    const next = new Date(start.getTime() + 105 * MINUTE);
    const second = cellsFor(next, 105).map((cell) => cell.getTime());

    expect(first.some((cell) => second.includes(cell))).toBe(false);
  });

  it("makes two bookings that overlap share a block, which the unique index then refuses", () => {
    const first = cellsFor(start, 105).map((cell) => cell.getTime());
    const overlapping = cellsFor(new Date(start.getTime() + 30 * MINUTE), 105).map((cell) => cell.getTime());

    expect(first.some((cell) => overlapping.includes(cell))).toBe(true);
  });
});
