import { describe, expect, it } from "vitest";
import { lastMonths } from "../services/analyticsMonths";

describe("monthly chart range", () => {
  it("lists twelve months and crosses the new year", () => {
    const { months } = lastMonths("Asia/Dhaka", 12, new Date("2027-01-15T00:00:00Z"));
    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2026-02");
    expect(months[11]).toBe("2027-01");
  });

  it("uses the local month, not the UTC one", () => {
    const { months, from } = lastMonths("Asia/Dhaka", 2, new Date("2026-12-31T20:00:00Z"));
    expect(months).toEqual(["2026-12", "2027-01"]);
    expect(from.toISOString()).toBe("2026-11-30T18:00:00.000Z");
  });
});
