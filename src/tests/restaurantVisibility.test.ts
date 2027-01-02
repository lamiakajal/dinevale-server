import { describe, expect, it } from "vitest";
import { restaurantIsLive } from "../services/restaurantVisibility";

describe("restaurant visibility", () => {
  it("shows only approved restaurants of owners who are not blocked", () => {
    expect(restaurantIsLive("approved", false)).toBe(true);
    expect(restaurantIsLive(undefined, false)).toBe(true);
    expect(restaurantIsLive("pending", false)).toBe(false);
    expect(restaurantIsLive("rejected", false)).toBe(false);
    expect(restaurantIsLive("approved", true)).toBe(false);
  });
});
