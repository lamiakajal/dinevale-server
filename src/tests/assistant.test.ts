import { describe, expect, it } from "vitest";
import { parseModelReply, pickKnown } from "../services/assistantReply";
import { assistantRequestSchema } from "../validators/assistant";

describe("assistant request", () => {
  it("accepts a question from the visitor", () => {
    expect(assistantRequestSchema.safeParse({ messages: [{ role: "user", text: "Any pizza?" }] }).success).toBe(true);
  });

  it("rejects long text, long history and a last turn that is not the visitor", () => {
    const user = { role: "user", text: "hi" };
    expect(assistantRequestSchema.safeParse({ messages: [{ role: "user", text: "a".repeat(601) }] }).success).toBe(false);
    expect(assistantRequestSchema.safeParse({ messages: Array(11).fill(user) }).success).toBe(false);
    expect(assistantRequestSchema.safeParse({ messages: [user, { role: "assistant", text: "hello" }] }).success).toBe(false);
  });
});

describe("assistant reply", () => {
  it("returns nothing for text that is not the expected shape", () => {
    expect(parseModelReply("not json")).toBeNull();
    expect(parseModelReply('{"dishIds":[]}')).toBeNull();
  });

  it("fills missing lists", () => {
    expect(parseModelReply('{"reply":"Hi"}')).toMatchObject({ reply: "Hi", dishIds: [], suggestions: [] });
  });

  it("drops ids that are not in the database and repeats", () => {
    const rows = [{ id: "a" }, { id: "b" }];
    expect(pickKnown(["b", "made-up", "b", "a"], rows, (row) => row.id)).toEqual([{ id: "b" }, { id: "a" }]);
  });
});
