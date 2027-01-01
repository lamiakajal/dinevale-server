import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { requireRole } from "../middleware/requireRole";
import { setRequestUser } from "../utils/requestUser";

function requestAs(role: "customer" | "vendor" | "admin") {
  const req = {} as Request;
  setRequestUser(req, { id: "1", name: "Test", email: "test@example.com", image: null, role });
  return req;
}

describe("role guard", () => {
  it("lets an allowed role through", () => {
    const next = vi.fn();
    requireRole("admin")(requestAs("admin"), {} as Response, next);
    expect(next).toHaveBeenCalledWith();
  });

  it("stops every other role with a 403", () => {
    for (const role of ["customer", "vendor"] as const) {
      const next = vi.fn();
      let thrown: unknown;
      try {
        requireRole("admin")(requestAs(role), {} as Response, next);
        thrown = next.mock.calls[0]?.[0];
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toMatchObject({ status: 403 });
    }
  });
});
