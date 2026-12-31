import { describe, expect, it } from "vitest";
import { nextReservationStatuses } from "../constants/booking";
import { allowedNextStatuses } from "../constants/orders";

describe("order steps", () => {
  it("lets a restaurant accept or reject a new order", () => {
    expect(allowedNextStatuses("pending", "delivery")).toEqual(["accepted", "rejected"]);
  });

  it("sends delivery orders out and pickup orders straight to delivered", () => {
    expect(allowedNextStatuses("preparing", "delivery")).toEqual(["out_for_delivery"]);
    expect(allowedNextStatuses("preparing", "pickup")).toEqual(["delivered"]);
  });

  it("has no way forward from a finished order", () => {
    for (const status of ["delivered", "rejected", "cancelled"] as const) {
      expect(allowedNextStatuses(status, "delivery")).toEqual([]);
    }
  });

  it("never skips a step", () => {
    expect(allowedNextStatuses("accepted", "delivery")).not.toContain("delivered");
    expect(allowedNextStatuses("pending", "delivery")).not.toContain("preparing");
  });
});

describe("booking steps", () => {
  it("lets a restaurant confirm or decline a request", () => {
    expect(nextReservationStatuses("pending")).toEqual(["confirmed", "declined"]);
  });

  it("allows seating, a no-show or a cancellation after confirming", () => {
    expect(nextReservationStatuses("confirmed")).toEqual(["seated", "no_show", "cancelled"]);
  });

  it("ends after completed, declined, cancelled and no-show", () => {
    for (const status of ["completed", "declined", "cancelled", "no_show"] as const) {
      expect(nextReservationStatuses(status)).toEqual([]);
    }
  });
});
