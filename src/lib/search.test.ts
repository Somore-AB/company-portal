import { describe, expect, it } from "vitest";
import { containsPattern } from "./search";

describe("containsPattern", () => {
  it("lower-cases and escapes wildcards", () => {
    expect(containsPattern("ÖBERG")).toBe("%öberg%");
    expect(containsPattern("50%_a\\b")).toBe("%50\\%\\_a\\\\b%");
  });
});
