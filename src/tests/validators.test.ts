import { describe, expect, it } from "vitest";
import { defaultBookingSettings } from "../constants/booking";
import { analyticsQuerySchema } from "../validators/analytics";
import { bookingSettingsSchema } from "../validators/booking";
import { createOrderSchema } from "../validators/order";
import { profileSchema } from "../validators/profile";
import { createReservationSchema } from "../validators/reservation";
import { createReviewsSchema } from "../validators/review";

const id = "507f1f77bcf86cd799439011";

const order = {
  restaurantId: id,
  items: [{ itemId: id, quantity: 2 }],
  mode: "delivery" as const,
  scheduledFor: "2026-12-30T12:00:00.000Z",
  address: "House 4, Road 2, Gulshan",
  phone: "+8801712345678",
};

describe("createOrderSchema", () => {
  it("accepts a complete delivery order and fills in empty add-ons", () => {
    const result = createOrderSchema.safeParse(order);

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.items[0].addOns).toEqual([]);
  });

  it("needs an address for delivery but not for pickup", () => {
    const { address: _address, ...withoutAddress } = order;

    expect(createOrderSchema.safeParse(withoutAddress).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...withoutAddress, mode: "pickup" }).success).toBe(true);
  });

  it("rejects a bad phone number, a bad quantity and a bad time", () => {
    expect(createOrderSchema.safeParse({ ...order, phone: "abc" }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...order, items: [{ itemId: id, quantity: 0 }] }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...order, items: [{ itemId: id, quantity: 21 }] }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...order, scheduledFor: "tomorrow" }).success).toBe(false);
  });

  it("does not let the client send a price or a total", () => {
    expect(createOrderSchema.safeParse({ ...order, total: 1 }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...order, items: [{ itemId: id, quantity: 1, price: 0 }] }).success).toBe(false);
  });
});

describe("bookingSettingsSchema", () => {
  it("accepts the default rules", () => {
    expect(bookingSettingsSchema.safeParse(defaultBookingSettings()).success).toBe(true);
  });

  it("rejects a closing time before the opening time", () => {
    const settings = defaultBookingSettings();
    settings.openingHours[2] = { day: 2, closed: false, open: "22:00", close: "11:00" };

    expect(bookingSettingsSchema.safeParse(settings).success).toBe(false);
  });

  it("allows a closed day to keep any hours", () => {
    const settings = defaultBookingSettings();
    settings.openingHours[0] = { day: 0, closed: true, open: "22:00", close: "11:00" };

    expect(bookingSettingsSchema.safeParse(settings).success).toBe(true);
  });

  it("rejects an invalid time zone, a missing day and an odd table time", () => {
    expect(bookingSettingsSchema.safeParse({ ...defaultBookingSettings(), timeZone: "Mars/Olympus" }).success).toBe(false);
    expect(
      bookingSettingsSchema.safeParse({ ...defaultBookingSettings(), openingHours: defaultBookingSettings().openingHours.slice(1) }).success,
    ).toBe(false);
    expect(bookingSettingsSchema.safeParse({ ...defaultBookingSettings(), slotMinutes: 45 }).success).toBe(false);
  });
});

describe("createReservationSchema", () => {
  const booking = { restaurantId: id, date: "2026-12-30", time: "19:00", partySize: 4, phone: "01712345678" };

  it("defaults the seating to any", () => {
    const result = createReservationSchema.safeParse(booking);

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.seating).toBe("any");
  });

  it("rejects a bad time and an empty party", () => {
    expect(createReservationSchema.safeParse({ ...booking, time: "7pm" }).success).toBe(false);
    expect(createReservationSchema.safeParse({ ...booking, partySize: 0 }).success).toBe(false);
  });
});

describe("profileSchema", () => {
  it("accepts a name and lets null clear a value", () => {
    expect(profileSchema.safeParse({ name: "Aisha Rahman" }).success).toBe(true);
    expect(profileSchema.safeParse({ phone: null, savedAddress: null }).success).toBe(true);
  });

  it("refuses to change the role or any other field", () => {
    expect(profileSchema.safeParse({ role: "admin" }).success).toBe(false);
    expect(profileSchema.safeParse({ isBlocked: false }).success).toBe(false);
  });

  it("refuses an address that is too short", () => {
    expect(profileSchema.safeParse({ savedAddress: "short" }).success).toBe(false);
  });
});

describe("other schemas", () => {
  it("defaults the chart range to 30 days and refuses unknown ranges", () => {
    expect(analyticsQuerySchema.parse({}).range).toBe("30d");
    expect(analyticsQuerySchema.safeParse({ range: "1y" }).success).toBe(false);
  });

  it("keeps ratings between one and five and needs at least one review", () => {
    const review = { targetType: "item" as const, targetId: id, rating: 5 };

    expect(createReviewsSchema.safeParse({ orderId: id, reviews: [review] }).success).toBe(true);
    expect(createReviewsSchema.safeParse({ orderId: id, reviews: [{ ...review, rating: 6 }] }).success).toBe(false);
    expect(createReviewsSchema.safeParse({ orderId: id, reviews: [] }).success).toBe(false);
  });
});
