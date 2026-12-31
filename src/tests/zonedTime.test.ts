import { describe, expect, it } from "vitest";
import { addDays, isRealDate, localDate, toMinutes, toTime, weekdayOf, zonedToUtc } from "../utils/zonedTime";

describe("zonedToUtc", () => {
  it("turns a Dhaka evening into the right UTC moment", () => {
    expect(zonedToUtc("2026-12-20", "19:00", "Asia/Dhaka").toISOString()).toBe("2026-12-20T13:00:00.000Z");
  });

  it("follows daylight saving time", () => {
    expect(zonedToUtc("2026-07-01", "12:00", "America/New_York").toISOString()).toBe("2026-07-01T16:00:00.000Z");
    expect(zonedToUtc("2026-01-15", "12:00", "America/New_York").toISOString()).toBe("2026-01-15T17:00:00.000Z");
  });
});

describe("localDate", () => {
  it("gives the calendar day of the restaurant, not of the server", () => {
    // 20:00 UTC is already 02:00 the next morning in Dhaka
    expect(localDate(new Date("2026-12-20T20:00:00Z"), "Asia/Dhaka")).toBe("2026-12-21");
    expect(localDate(new Date("2026-12-20T20:00:00Z"), "UTC")).toBe("2026-12-20");
  });
});

describe("calendar helpers", () => {
  it("adds days across months and years", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("finds the weekday", () => {
    // 28 December 2026 is a Monday
    expect(weekdayOf("2026-12-28")).toBe(1);
  });

  it("rejects days that do not exist", () => {
    expect(isRealDate("2026-02-30")).toBe(false);
    expect(isRealDate("2026-02-29")).toBe(false);
    expect(isRealDate("2028-02-29")).toBe(true);
  });

  it("converts between clock times and minutes", () => {
    expect(toMinutes("19:30")).toBe(1170);
    expect(toTime(1170)).toBe("19:30");
    expect(toTime(65)).toBe("01:05");
  });
});
