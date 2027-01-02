type CatalogDish = {
  id: string;
  itemName: string;
  price: number;
  image: string | null;
  variants: unknown[];
  restaurant: { id: string; slug: string; name: string };
};

// the model only names dishes, the name and price always come from the database
export function buildCartProposal(wanted: { dishId: string; quantity: number }[], dishes: CatalogDish[]) {
  const byId = new Map(dishes.map((dish) => [dish.id, dish]));
  const lines: { itemId: string; name: string; image: string | null; unitPrice: number; quantity: number }[] = [];
  let restaurant: CatalogDish["restaurant"] | null = null;

  for (const entry of wanted) {
    const dish = byId.get(entry.dishId);
    // a dish with sizes needs the guest to choose, and a cart holds one kitchen
    if (!dish || dish.variants.length > 0 || (restaurant && restaurant.id !== dish.restaurant.id)) continue;
    if (lines.some((line) => line.itemId === dish.id)) continue;

    restaurant = dish.restaurant;
    const quantity = Math.min(10, Math.max(1, Math.round(entry.quantity) || 1));
    lines.push({ itemId: dish.id, name: dish.itemName, image: dish.image, unitPrice: dish.price, quantity });
  }

  if (!restaurant || lines.length === 0) return null;
  return { restaurantId: restaurant.id, restaurantSlug: restaurant.slug, restaurantName: restaurant.name, lines: lines.slice(0, 6) };
}
