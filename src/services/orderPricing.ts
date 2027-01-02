import type { ObjectId, WithId } from "mongodb";
import { DELIVERY_FEE } from "../constants/orders";
import { getDb } from "../db/client";
import type { MenuItemDoc } from "../types/menu";
import type { OrderLine, OrderMode } from "../types/order";
import type { RestaurantDoc } from "../types/restaurant";
import { HttpError } from "../utils/httpError";
import { toObjectId } from "../utils/ownership";
import type { CreateOrderInput } from "../validators/order";

export const roundMoney = (value: number) => Math.round(value * 100) / 100;

type LineInput = CreateOrderInput["items"][number];

// the price of one line, worked out from the dish itself and never from anything the client sent
export function priceLine(item: WithId<MenuItemDoc>, line: LineInput): OrderLine {
  let base = item.price;
  if (line.variant) {
    const variant = item.variants.find((option) => option.name === line.variant);
    if (!variant) throw new HttpError(400, `Choose a valid size for ${item.itemName}`);
    base = variant.price;
  } else if (item.variants.length > 0) {
    throw new HttpError(400, `Choose a size for ${item.itemName}`);
  }

  if (new Set(line.addOns).size !== line.addOns.length) {
    throw new HttpError(400, "An add-on was chosen twice");
  }
  const addOns = line.addOns.map((name) => {
    const addOn = item.addOns.find((option) => option.name === name);
    if (!addOn) throw new HttpError(400, `${name} is not available for ${item.itemName}`);
    return addOn;
  });

  const unitPrice = roundMoney(base + addOns.reduce((sum, addOn) => sum + addOn.price, 0));

  return {
    itemId: item._id,
    name: item.itemName,
    image: item.images[0] ?? null,
    variant: line.variant ?? null,
    addOns,
    unitPrice,
    quantity: line.quantity,
    lineTotal: roundMoney(unitPrice * line.quantity),
  };
}

export function orderTotals(lines: OrderLine[], mode: OrderMode) {
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0));
  const deliveryFee = mode === "delivery" ? DELIVERY_FEE : 0;

  return { subtotal, deliveryFee, total: roundMoney(subtotal + deliveryFee) };
}

// only approved, available dishes of this restaurant can be priced
export async function priceDishes(restaurantId: ObjectId, wanted: LineInput[]) {
  const db = await getDb();
  const itemIds = [...new Set(wanted.map((line) => line.itemId))].map((id) => toObjectId(id));
  const items = await db
    .collection<MenuItemDoc>("menuItems")
    .find({ _id: { $in: itemIds }, restaurantId, status: "approved", isAvailable: true })
    .toArray();
  const byId = new Map(items.map((item) => [item._id.toString(), item]));

  return wanted.map((line) => {
    const item = byId.get(line.itemId);
    if (!item) throw new HttpError(400, "One of the dishes is no longer available");
    return priceLine(item, line);
  });
}

// prices always come from the database, whatever the client sends is only a choice of options
export async function priceOrder(input: CreateOrderInput) {
  const db = await getDb();

  const restaurant = await db
    .collection<RestaurantDoc>("restaurants")
    .findOne({ _id: toObjectId(input.restaurantId), isActive: true });
  if (!restaurant) throw new HttpError(404, "Restaurant not found");
  if (!restaurant.serviceModes.includes(input.mode)) {
    throw new HttpError(400, `This restaurant does not offer ${input.mode}`);
  }

  const lines = await priceDishes(restaurant._id, input.items);

  return { restaurant, lines, ...orderTotals(lines, input.mode) };
}
