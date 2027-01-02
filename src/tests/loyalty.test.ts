import { describe, expect, it } from "vitest";
import { pointsEarned, tierFor } from "../services/loyaltyRules";

describe("loyalty points", () => {
  it("counts whole units and names the tier", () => {
    expect(pointsEarned([10.5, 10.4])).toBe(20);
    expect(pointsEarned([])).toBe(0);
    expect([tierFor(0), tierFor(300), tierFor(1000)]).toEqual(["Bronze", "Silver", "Gold"]);
  });
});
