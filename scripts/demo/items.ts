export type DemoItem = {
  restaurant: string;
  name: string;
  file: string;
  category: string;
  cuisine: string;
  price: number;
  description: string;
  tags?: string[];
  rating: number;
  reviews: number;
  variants?: { name: string; price: number }[];
  addOns?: { name: string; price: number }[];
};

const pizzaSizes = (small: number) => [
  { name: "Small", price: small },
  { name: "Medium", price: small + 3 },
  { name: "Large", price: small + 6 },
];

const burgerAddOns = [
  { name: "Extra cheese", price: 1 },
  { name: "Extra patty", price: 3.5 },
  { name: "Bacon", price: 2 },
];

export const demoItems: DemoItem[] = [
  // Grill House
  { restaurant: "grill-house", name: "Classic Cheeseburger", file: "item-classic-cheeseburger.jpg", category: "burgers", cuisine: "american", price: 9.5, description: "A juicy beef patty with melted cheddar, lettuce, tomato and pickles on a toasted bun.", rating: 4.8, reviews: 42, addOns: burgerAddOns },
  { restaurant: "grill-house", name: "BBQ Bacon Burger", file: "item-bbq-bacon-burger.jpg", category: "burgers", cuisine: "american", price: 11.5, description: "Smoky barbecue sauce, crispy bacon and cheddar on a flame-grilled beef patty.", rating: 4.7, reviews: 31, addOns: burgerAddOns },
  { restaurant: "grill-house", name: "Spicy Chicken Burger", file: "item-spicy-chicken-burger.jpg", category: "burgers", cuisine: "american", price: 10, description: "Crispy chicken thigh with hot sauce, slaw and pickles in a brioche bun.", tags: ["spicy", "halal"], rating: 4.6, reviews: 27, addOns: burgerAddOns },
  { restaurant: "grill-house", name: "Loaded Cheese Fries", file: "item-loaded-cheese-fries.jpg", category: "sides", cuisine: "american", price: 6.5, description: "Golden fries topped with melted cheese sauce, jalapenos and spring onion.", tags: ["vegetarian"], rating: 4.6, reviews: 36 },
  { restaurant: "grill-house", name: "Onion Rings", file: "item-onion-rings.jpg", category: "sides", cuisine: "american", price: 5, description: "Thick-cut onion rings in a crunchy batter, served with a creamy dip.", tags: ["vegetarian"], rating: 4.4, reviews: 18 },
  { restaurant: "grill-house", name: "Mozzarella Sticks", file: "item-mozzarella-sticks.jpg", category: "sides", cuisine: "american", price: 6, description: "Crumb-coated mozzarella fried until crisp, with marinara sauce for dipping.", tags: ["vegetarian"], rating: 4.5, reviews: 22 },

  // Cluck Corner
  { restaurant: "cluck-corner", name: "Crispy Chicken Bucket", file: "item-crispy-chicken-bucket.jpg", category: "fried-chicken", cuisine: "american", price: 14, description: "Eight pieces of golden fried chicken with a seasoned crust, made to share.", tags: ["halal"], rating: 4.7, reviews: 58 },
  { restaurant: "cluck-corner", name: "Crispy Chicken Sandwich", file: "item-crispy-chicken-sandwich.jpg", category: "fried-chicken", cuisine: "american", price: 8.5, description: "A crunchy fried chicken fillet with pickles and mayo in a soft bun.", tags: ["halal"], rating: 4.6, reviews: 33 },
  { restaurant: "cluck-corner", name: "Nashville Hot Chicken", file: "item-nashville-hot-chicken.jpg", category: "fried-chicken", cuisine: "american", price: 11, description: "Fried chicken brushed with fiery cayenne oil and served on white bread with pickles.", tags: ["spicy", "halal"], rating: 4.8, reviews: 39 },
  { restaurant: "cluck-corner", name: "Buffalo Wings", file: "item-buffalo-wings.jpg", category: "wings", cuisine: "american", price: 10.5, description: "Crispy wings tossed in tangy buffalo sauce, with celery and blue cheese dip.", tags: ["spicy", "halal"], rating: 4.7, reviews: 44 },
  { restaurant: "cluck-corner", name: "Honey Garlic Wings", file: "item-honey-garlic-wings.jpg", category: "wings", cuisine: "american", price: 10.5, description: "Sticky wings glazed in sweet honey and roasted garlic, finished with sesame.", tags: ["halal"], rating: 4.6, reviews: 29 },
  { restaurant: "cluck-corner", name: "Chicken Tenders with Dips", file: "item-chicken-tenders-with-dipping-sauces.jpg", category: "wings", cuisine: "american", price: 9, description: "Hand-breaded chicken tenders with three dipping sauces.", tags: ["halal", "kids-favorite"], rating: 4.5, reviews: 24 },

  // Slice Co
  { restaurant: "slice-co", name: "Margherita Pizza", file: "item-margherita-pizza.jpg", category: "pizza", cuisine: "italian", price: 9, description: "San Marzano tomato, fresh mozzarella and basil on a wood-fired crust.", tags: ["vegetarian"], rating: 4.9, reviews: 61, variants: pizzaSizes(9) },
  { restaurant: "slice-co", name: "Pepperoni Pizza", file: "item-pepperoni-pizza.jpg", category: "pizza", cuisine: "italian", price: 10, description: "Crisp-edged pepperoni, mozzarella and tomato sauce on a blistered crust.", rating: 4.8, reviews: 52, variants: pizzaSizes(10) },
  { restaurant: "slice-co", name: "BBQ Chicken Pizza", file: "item-bbq-chicken-pizza.jpg", category: "pizza", cuisine: "italian", price: 11, description: "Grilled chicken, red onion and cilantro over smoky barbecue sauce and mozzarella.", tags: ["halal"], rating: 4.6, reviews: 28, variants: pizzaSizes(11) },
  { restaurant: "slice-co", name: "Spaghetti and Meatballs", file: "item-spaghetti-and-meatballs.jpg", category: "pasta", cuisine: "italian", price: 12, description: "Slow-simmered tomato sauce, tender beef meatballs and fresh spaghetti.", rating: 4.7, reviews: 34 },
  { restaurant: "slice-co", name: "Chicken Alfredo Pasta", file: "item-chicken-alfredo-pasta.jpg", category: "pasta", cuisine: "italian", price: 12.5, description: "Fettuccine in a creamy parmesan sauce with sliced grilled chicken.", tags: ["halal"], rating: 4.6, reviews: 30 },
  { restaurant: "slice-co", name: "Creamy Mac and Cheese", file: "item-creamy-mac-and-cheese.jpg", category: "pasta", cuisine: "american", price: 8.5, description: "Elbow pasta baked in a three cheese sauce with a golden breadcrumb top.", tags: ["vegetarian", "kids-favorite"], rating: 4.7, reviews: 37 },
  { restaurant: "slice-co", name: "Caesar Salad", file: "item-caesar-salad.jpg", category: "salads", cuisine: "italian", price: 8, description: "Crisp romaine, shaved parmesan and garlic croutons with classic Caesar dressing.", rating: 4.4, reviews: 16 },
  { restaurant: "slice-co", name: "Greek Salad", file: "item-greek-salad.jpg", category: "salads", cuisine: "mediterranean", price: 8.5, description: "Tomato, cucumber, olives, red onion and feta with oregano and olive oil.", tags: ["vegetarian", "gluten-free"], rating: 4.5, reviews: 19 },

  // Taco Lane
  { restaurant: "taco-lane", name: "Beef Tacos", file: "item-beef-tacos.jpg", category: "tacos", cuisine: "mexican", price: 8.75, description: "Three corn tortillas with seasoned beef, onion, cilantro and lime.", tags: ["gluten-free"], rating: 4.6, reviews: 35 },
  { restaurant: "taco-lane", name: "Chicken Burrito", file: "item-chicken-burrito.jpg", category: "tacos", cuisine: "mexican", price: 9.5, description: "A large flour tortilla filled with grilled chicken, rice, beans, cheese and salsa.", tags: ["halal"], rating: 4.5, reviews: 26 },
  { restaurant: "taco-lane", name: "Loaded Nachos", file: "item-loaded-nachos.jpg", category: "tacos", cuisine: "mexican", price: 9, description: "Crisp tortilla chips with melted cheese, beans, jalapenos, salsa and sour cream.", tags: ["vegetarian", "spicy"], rating: 4.6, reviews: 31 },
  { restaurant: "taco-lane", name: "Chicken Rice Bowl", file: "item-chicken-rice-bowl.jpg", category: "salads", cuisine: "mexican", price: 9.5, description: "Cilantro rice with grilled chicken, black beans, corn, avocado and lime crema.", tags: ["halal"], rating: 4.5, reviews: 21 },
  { restaurant: "taco-lane", name: "Fresh Lemonade", file: "item-fresh-lemonade.jpg", category: "drinks", cuisine: "american", price: 3.5, description: "Freshly squeezed lemons, a little sugar and plenty of ice.", tags: ["vegan", "gluten-free"], rating: 4.4, reviews: 17 },
  { restaurant: "taco-lane", name: "Iced Coffee", file: "item-iced-coffee.jpg", category: "drinks", cuisine: "american", price: 4, description: "Cold-brewed coffee over ice with a splash of milk.", tags: ["vegetarian"], rating: 4.5, reviews: 20 },
  { restaurant: "taco-lane", name: "Strawberry Smoothie", file: "item-strawberry-smoothie.jpg", category: "drinks", cuisine: "american", price: 4.5, description: "Blended strawberries, banana and yogurt, thick and cold.", tags: ["vegetarian", "gluten-free"], rating: 4.6, reviews: 23 },

  // Sunny Side
  { restaurant: "sunny-side", name: "Pancake Stack with Maple Syrup", file: "item-pancake-stack-with-maple-syrup.jpg", category: "breakfast", cuisine: "american", price: 8, description: "Three fluffy buttermilk pancakes with whipped butter and warm maple syrup.", tags: ["vegetarian", "kids-favorite"], rating: 4.8, reviews: 40 },
  { restaurant: "sunny-side", name: "Egg and Bacon Breakfast Plate", file: "item-egg-and-bacon-breakfast-plate.jpg", category: "breakfast", cuisine: "american", price: 9, description: "Two eggs your way with crispy bacon, toast and roasted tomato.", rating: 4.6, reviews: 25 },
  { restaurant: "sunny-side", name: "Waffles with Berries", file: "item-waffles-with-berries.jpg", category: "breakfast", cuisine: "american", price: 8.5, description: "A crisp Belgian waffle with fresh berries, cream and a dusting of sugar.", tags: ["vegetarian"], rating: 4.7, reviews: 28 },
  { restaurant: "sunny-side", name: "Club Sandwich", file: "item-club-sandwich.jpg", category: "sandwiches", cuisine: "american", price: 9, description: "Triple-decker toast with chicken, egg, lettuce and tomato, served with fries.", tags: ["halal"], rating: 4.5, reviews: 19 },
  { restaurant: "sunny-side", name: "Grilled Cheese Sandwich", file: "item-grilled-cheese-sandwich.jpg", category: "sandwiches", cuisine: "american", price: 6.5, description: "Buttery sourdough with a thick layer of melted cheddar and mozzarella.", tags: ["vegetarian", "kids-favorite"], rating: 4.6, reviews: 22 },
  { restaurant: "sunny-side", name: "Classic Hot Dog", file: "item-classic-hot-dog.jpg", category: "sandwiches", cuisine: "american", price: 5.5, description: "A grilled beef frankfurter in a soft bun with mustard and onions.", tags: ["halal"], rating: 4.3, reviews: 15 },

  // Sweet Tooth
  { restaurant: "sweet-tooth", name: "Chocolate Brownie with Ice Cream", file: "item-chocolate-brownie-with-ice-cream.jpg", category: "desserts", cuisine: "american", price: 7, description: "A warm fudgy brownie with a scoop of vanilla ice cream and chocolate sauce.", tags: ["vegetarian"], rating: 4.9, reviews: 47 },
  { restaurant: "sweet-tooth", name: "New York Cheesecake", file: "item-new-york-cheesecake-slice.jpg", category: "desserts", cuisine: "american", price: 7.25, description: "A dense, creamy cheesecake slice on a buttery biscuit base with berry sauce.", tags: ["vegetarian"], rating: 4.8, reviews: 33 },
  { restaurant: "sweet-tooth", name: "Cookie Milkshake", file: "item-oreo-style-cookie-milkshake.jpg", category: "desserts", cuisine: "american", price: 6.25, description: "A thick vanilla shake blended with chocolate cookies and topped with whipped cream.", tags: ["vegetarian", "kids-favorite"], rating: 4.7, reviews: 38 },
];
