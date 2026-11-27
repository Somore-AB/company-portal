import { describe, expect, it } from "vitest";
import { generateTemporaryPassword } from "./temp-password";

describe("generateTemporaryPassword", () => {
  it("is four groups of four unambiguous characters", () => {
    const password = generateTemporaryPassword();
    expect(password).toMatch(/^[a-km-zA-HJ-NP-Z2-9]{4}(-[a-km-zA-HJ-NP-Z2-9]{4}){3}$/);
    expect(password).not.toMatch(/[01lIoO]/);
  });

  it("meets the minimum password length and differs every time", () => {
    const passwords = new Set(Array.from({ length: 200 }, generateTemporaryPassword));
    expect(passwords.size).toBe(200);
    for (const password of passwords) expect(password.length).toBeGreaterThanOrEqual(8);
  });
});
