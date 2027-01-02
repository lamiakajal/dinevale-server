type SeedEntry = { name: string; slug: string; image: string | null };

// dish categories, each has a photo in the client
export const categorySeed: SeedEntry[] = [
  { name: "Burgers", slug: "burgers", image: "/images/categories/cat-burgers.jpg" },
  { name: "Pizza", slug: "pizza", image: "/images/categories/cat-pizza.jpg" },
  { name: "Fried chicken", slug: "fried-chicken", image: "/images/categories/cat-fried-chicken.jpg" },
  { name: "Wings and tenders", slug: "wings", image: "/images/categories/cat-wings.jpg" },
  { name: "Fries and sides", slug: "sides", image: "/images/categories/cat-sides.jpg" },
  { name: "Hot dogs and sandwiches", slug: "sandwiches", image: "/images/categories/cat-sandwiches.jpg" },
  { name: "Tacos and burritos", slug: "tacos", image: "/images/categories/cat-tacos.jpg" },
  { name: "Pasta and mac and cheese", slug: "pasta", image: "/images/categories/cat-pasta.jpg" },
  { name: "Salads and bowls", slug: "salads", image: "/images/categories/cat-salads.jpg" },
  { name: "Breakfast", slug: "breakfast", image: "/images/categories/cat-breakfast.jpg" },
  { name: "Desserts and shakes", slug: "desserts", image: "/images/categories/cat-desserts.jpg" },
  { name: "Drinks", slug: "drinks", image: "/images/categories/cat-drinks.jpg" },
  { name: "Rice and biryani", slug: "rice-and-biryani", image: "/images/categories/cat-rice-and-biryani.jpg" },
  { name: "Noodles and ramen", slug: "noodles-and-ramen", image: "/images/categories/cat-noodles-and-ramen.jpg" },
  { name: "Sushi and rolls", slug: "sushi-and-rolls", image: "/images/categories/cat-sushi-and-rolls.jpg" },
  { name: "Curries and stews", slug: "curries-and-stews", image: "/images/categories/cat-curries-and-stews.jpg" },
  { name: "Kebabs and grills", slug: "kebabs-and-grills", image: "/images/categories/cat-kebabs-and-grills.jpg" },
  { name: "Dumplings and dim sum", slug: "dumplings-and-dim-sum", image: "/images/categories/cat-dumplings-and-dim-sum.jpg" },
  { name: "Soups", slug: "soups", image: "/images/categories/cat-soups.jpg" },
  { name: "Seafood", slug: "seafood", image: "/images/categories/cat-seafood.jpg" },
  { name: "Street food and snacks", slug: "street-food-and-snacks", image: "/images/categories/cat-street-food-and-snacks.jpg" },
];

// cuisines are the food cultures, the admin can add more later
export const cuisineSeed: SeedEntry[] = [
  { name: "American", slug: "american", image: null },
  { name: "Bangladeshi", slug: "bangladeshi", image: null },
  { name: "Indian", slug: "indian", image: null },
  { name: "Pakistani", slug: "pakistani", image: null },
  { name: "Chinese", slug: "chinese", image: null },
  { name: "Japanese", slug: "japanese", image: null },
  { name: "Korean", slug: "korean", image: null },
  { name: "Thai", slug: "thai", image: null },
  { name: "Indonesian", slug: "indonesian", image: null },
  { name: "Vietnamese", slug: "vietnamese", image: null },
  { name: "Mexican", slug: "mexican", image: null },
  { name: "Italian", slug: "italian", image: null },
  { name: "Turkish", slug: "turkish", image: null },
  { name: "Lebanese", slug: "lebanese", image: null },
  { name: "Mediterranean and Greek", slug: "mediterranean", image: null },
  { name: "Arabian", slug: "arabian", image: null },
];
