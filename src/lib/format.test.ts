import { describe, expect, it } from "vitest";
import { formatDateTime, formatMoney, nextDay, stockholmDayStart } from "./format";

describe("formatMoney", () => {
  it("formats SEK the Swedish way", () => {
    expect(formatMoney(12345.5, "SEK").replace(/\u00a0|\u202f/g, " ")).toBe("12 345,50 kr");
  });
});

describe("formatDateTime", () => {
  it("shows Swedish time in sv-SE format", () => {
    expect(formatDateTime("2026-01-15T12:00:00Z")).toBe("2026-01-15 13:00");
    expect(formatDateTime("2026-07-15T12:00:00Z")).toBe("2026-07-15 14:00");
  });
});

describe("stockholmDayStart", () => {
  it("handles winter and summer time", () => {
    expect(stockholmDayStart("2026-01-15")).toBe("2026-01-14T23:00:00.000Z");
    expect(stockholmDayStart("2026-07-15")).toBe("2026-07-14T22:00:00.000Z");
  });

  it("handles the days clocks change", () => {
    expect(stockholmDayStart("2026-03-29")).toBe("2026-03-28T23:00:00.000Z");
    expect(stockholmDayStart("2026-10-25")).toBe("2026-10-24T22:00:00.000Z");
  });
});

describe("nextDay", () => {
  it("rolls over months and years", () => {
    expect(nextDay("2026-01-31")).toBe("2026-02-01");
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
  });
});
