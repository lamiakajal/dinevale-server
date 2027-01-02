import { describe, expect, it } from "vitest";
import { newGroupCode } from "../services/groupCode";
import { groupCodeSchema } from "../validators/group";

describe("group order code", () => {
  it("is accepted by its own validator and hard to guess", () => {
    const codes = new Set(Array.from({ length: 200 }, newGroupCode));
    expect(codes.size).toBe(200);
    for (const code of codes) expect(groupCodeSchema.safeParse(code).success).toBe(true);
  });
});
