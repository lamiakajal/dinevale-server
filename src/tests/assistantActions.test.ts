import { describe, expect, it } from "vitest";
import { buildCartProposal } from "../services/assistantActions";

const dish = (id: string, restaurant: string, variants: unknown[] = []) => ({
  id,
  itemName: id,
  price: 10,
  image: null,
  variants,
  restaurant: { id: restaurant, slug: restaurant, name: restaurant },
});
const dishes = [dish("a", "r1"), dish("b", "r1"), dish("c", "r2"), dish("d", "r1", [{ name: "Large" }])];

describe("cart proposal", () => {
  it("keeps one kitchen, skips unknown or sized dishes and limits quantity", () => {
    const wanted = ["a", "made-up", "c", "d", "b", "a"].map((dishId) => ({ dishId, quantity: 50 }));
    const proposal = buildCartProposal(wanted, dishes);
    expect(proposal?.restaurantId).toBe("r1");
    expect(proposal?.lines.map((line) => [line.itemId, line.quantity])).toEqual([["a", 10], ["b", 10]]);
  });

  it("is empty when nothing can be added", () => {
    expect(buildCartProposal([{ dishId: "d", quantity: 1 }], dishes)).toBeNull();
  });
});
