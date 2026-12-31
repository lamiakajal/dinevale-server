export type DemoRestaurant = {
  slug: string;
  name: string;
  ownerName: string;
  ownerEmail: string;
  description: string;
  cuisines: string[];
  area: string;
  city: string;
  cover: string;
  serviceModes: ("delivery" | "pickup" | "dine-in")[];
  verified: boolean;
  premium: boolean;
};

const all: DemoRestaurant["serviceModes"] = ["delivery", "pickup", "dine-in"];

export const demoRestaurants: DemoRestaurant[] = [
  {
    slug: "grill-house",
    name: "Grill House",
    ownerName: "Grill House Owner",
    ownerEmail: "owner.grill-house@dinevale.demo",
    description: "Smash burgers, loaded fries and crispy sides, grilled to order.",
    cuisines: ["american"],
    area: "Gulshan",
    city: "Dhaka",
    cover: "/images/restaurants/resto-grill-house-cover.jpg",
    serviceModes: all,
    verified: true,
    premium: false,
  },
  {
    slug: "cluck-corner",
    name: "Cluck Corner",
    ownerName: "Cluck Corner Owner",
    ownerEmail: "owner.cluck-corner@dinevale.demo",
    description: "Golden fried chicken, glazed wings and crunchy tenders made for sharing.",
    cuisines: ["american"],
    area: "Banani",
    city: "Dhaka",
    cover: "/images/restaurants/resto-cluck-corner-cover.jpg",
    serviceModes: all,
    verified: false,
    premium: false,
  },
  {
    slug: "slice-co",
    name: "Slice Co",
    ownerName: "Slice Co Owner",
    ownerEmail: "owner.slice-co@dinevale.demo",
    description: "Wood-fired pizza, fresh pasta and crisp salads in a rustic dining room.",
    cuisines: ["italian", "mediterranean"],
    area: "Dhanmondi",
    city: "Dhaka",
    cover: "/images/restaurants/resto-slice-co-cover.jpg",
    serviceModes: all,
    verified: true,
    premium: true,
  },
  {
    slug: "taco-lane",
    name: "Taco Lane",
    ownerName: "Taco Lane Owner",
    ownerEmail: "owner.taco-lane@dinevale.demo",
    description: "Street-style tacos, burritos and nachos with cold drinks to match.",
    cuisines: ["mexican"],
    area: "Uttara",
    city: "Dhaka",
    cover: "/images/restaurants/resto-taco-lane-cover.jpg",
    serviceModes: all,
    verified: false,
    premium: false,
  },
  {
    slug: "sunny-side",
    name: "Sunny Side",
    ownerName: "Sunny Side Owner",
    ownerEmail: "owner.sunny-side@dinevale.demo",
    description: "A bright brunch cafe with pancakes, waffles and fresh sandwiches.",
    cuisines: ["american"],
    area: "Bashundhara",
    city: "Dhaka",
    cover: "/images/restaurants/resto-sunny-side-cover.jpg",
    serviceModes: all,
    verified: false,
    premium: false,
  },
  {
    slug: "sweet-tooth",
    name: "Sweet Tooth",
    ownerName: "Sweet Tooth Owner",
    ownerEmail: "owner.sweet-tooth@dinevale.demo",
    description: "Brownies, cheesecake and thick shakes in a retro dessert parlor.",
    cuisines: ["american"],
    area: "Mirpur",
    city: "Dhaka",
    cover: "/images/restaurants/resto-sweet-tooth-cover.jpg",
    serviceModes: all,
    verified: true,
    premium: false,
  },
];
