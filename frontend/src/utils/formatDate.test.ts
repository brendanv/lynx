import { describe, expect, it } from "vitest";
import { formatShortDate } from "./formatDate";

describe("formatShortDate", () => {
  const now = new Date(2026, 10, 18);

  it("omits the year for dates in the current year", () => {
    expect(formatShortDate(new Date(2026, 2, 4), now)).toBe("Mar 4");
  });

  it("includes the year for other years", () => {
    expect(formatShortDate(new Date(2024, 2, 4), now)).toBe("Mar 4, 2024");
  });

  it("returns undefined for missing or invalid dates", () => {
    expect(formatShortDate(null, now)).toBeUndefined();
    expect(formatShortDate("", now)).toBeUndefined();
    expect(formatShortDate("not a date", now)).toBeUndefined();
  });
});
