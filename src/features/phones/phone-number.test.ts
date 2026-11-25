import { describe, expect, it } from "vitest";
import { formatPhoneNumber, toE164 } from "./phone-number";

describe("toE164", () => {
  it("converts Swedish formats", () => {
    expect(toE164("070-123 45 67")).toBe("+46701234567");
    expect(toE164("0046 70 123 45 67")).toBe("+46701234567");
    expect(toE164("+46 (0)70")).toBeNull();
    expect(toE164("+46701234567")).toBe("+46701234567");
  });

  it("rejects text and wildcards", () => {
    expect(toE164("abc")).toBeNull();
    expect(toE164("070%")).toBeNull();
    expect(toE164("")).toBeNull();
  });
});

describe("formatPhoneNumber", () => {
  it("formats Swedish mobile numbers and leaves others", () => {
    expect(formatPhoneNumber("+46701234567")).toBe("070-123 45 67");
    expect(formatPhoneNumber("+4581234567")).toBe("+4581234567");
  });
});
