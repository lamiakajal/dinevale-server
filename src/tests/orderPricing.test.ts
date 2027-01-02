import { ObjectId, type WithId } from "mongodb";
import { describe, expect, it } from "vitest";
import { DELIVERY_FEE } from "../constants/orders";
import type { MenuItemDoc } from "../types/menu";
import { orderTotals, priceLine, roundMoney } from "./../services/orderPricing";

function dish(overrides: Partial<MenuItemDoc> = {}): WithId<MenuItemDoc> {
  return {
    _id: new ObjectId(),
    restaurantId: new ObjectId(),
    vendorId: new ObjectId(),
    itemName: "Margherita Pizza",
    categoryId: new ObjectId(),
    cuisineId: new ObjectId(),
    description: "Tomato, mozzarella and basil.",
    price: 9,
    location: "Dhanmondi, Dhaka",
    images: ["/images/menu/item-margherita-pizza.jpg"],
    variants: [],
    addOns: [],
    dietaryTags: [],
    prepTimeMinutes: null,
    status: "approved",
    isAvailable: true,
    avgRating: 0,
    reviewCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

const sizes = [
  { name: "Small", price: 9 },
  { name: "Medium", price: 12 },
  { name: "Large", price: 15 },
];

describe("priceLine", () => {
  it("uses the base price of a dish without sizes", () => {
    const line = priceLine(dish({ price: 9.99 }), { itemId: "x", addOns: [], quantity: 3 });

    expect(line.unitPrice).toBe(9.99);
    expect(line.lineTotal).toBe(29.97);
  });

  it("uses the full price of the chosen size and adds the extras", () => {
    const item = dish({ variants: sizes, addOns: [{ name: "Extra cheese", price: 1.5 }] });
    const line = priceLine(item, { itemId: "x", variant: "Medium", addOns: ["Extra cheese"], quantity: 2 });

    expect(line.unitPrice).toBe(13.5);
    expect(line.lineTotal).toBe(27);
    expect(line.variant).toBe("Medium");
  });

  it("asks for a size when the dish has sizes", () => {
    expect(() => priceLine(dish({ variants: sizes }), { itemId: "x", addOns: [], quantity: 1 })).toThrow(/Choose a size/);
  });

  it("refuses a size that does not exist", () => {
    expect(() => priceLine(dish({ variants: sizes }), { itemId: "x", variant: "Huge", addOns: [], quantity: 1 })).toThrow(
      /valid size/,
    );
  });

  it("refuses an add-on the dish does not have", () => {
    expect(() => priceLine(dish(), { itemId: "x", addOns: ["Truffle"], quantity: 1 })).toThrow(/not available/);
  });

  it("refuses the same add-on twice", () => {
    const item = dish({ addOns: [{ name: "Extra cheese", price: 1.5 }] });

    expect(() => priceLine(item, { itemId: "x", addOns: ["Extra cheese", "Extra cheese"], quantity: 1 })).toThrow(/twice/);
  });

  it("fails with a 400 so the customer sees the reason", () => {
    expect(() => priceLine(dish({ variants: sizes }), { itemId: "x", addOns: [], quantity: 1 })).toThrowError(
      expect.objectContaining({ status: 400 }),
    );
  });
});

describe("orderTotals", () => {
  const line = priceLine(dish({ price: 10 }), { itemId: "x", addOns: [], quantity: 2 });

  it("adds the delivery fee to delivery orders", () => {
    expect(orderTotals([line], "delivery")).toEqual({ subtotal: 20, deliveryFee: DELIVERY_FEE, total: 20 + DELIVERY_FEE });
  });

  it("does not charge a fee for pickup", () => {
    expect(orderTotals([line], "pickup")).toEqual({ subtotal: 20, deliveryFee: 0, total: 20 });
  });
});

describe("roundMoney", () => {
  it("keeps two decimals", () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(19.999)).toBe(20);
  });
});

describe("table orders", () => {
  it("have no delivery fee", () => {
    expect(orderTotals([], "dine-in").deliveryFee).toBe(0);
  });
});
