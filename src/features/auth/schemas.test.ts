import { describe, expect, it } from "vitest";
import { authErrorMessage } from "./errors";
import { emailLinkSchema, loginSchema, setPasswordSchema, totpCodeSchema } from "./schemas";

function firstMessage(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe("auth schemas", () => {
  it("trims the email and reports Swedish errors", () => {
    expect(loginSchema.parse({ email: " a@example.se ", password: "x" }).email).toBe("a@example.se");
    expect(firstMessage(loginSchema.safeParse({ email: "nope", password: "x" }))).toBe(
      "Ange en giltig e-postadress.",
    );
  });

  it("requires passwords of 8 to 72 characters that match", () => {
    expect(setPasswordSchema.safeParse({ password: "12345678", confirmPassword: "12345678" }).success).toBe(true);
    expect(firstMessage(setPasswordSchema.safeParse({ password: "1234567", confirmPassword: "1234567" }))).toBe(
      "Lösenordet måste vara minst 8 tecken.",
    );
    expect(firstMessage(setPasswordSchema.safeParse({ password: "a".repeat(73), confirmPassword: "a".repeat(73) }))).toBe(
      "Lösenordet får vara högst 72 tecken.",
    );
    expect(firstMessage(setPasswordSchema.safeParse({ password: "12345678", confirmPassword: "87654321" }))).toBe(
      "Lösenorden matchar inte.",
    );
  });

  it("accepts only six-digit codes", () => {
    expect(totpCodeSchema.parse(" 123456 ")).toBe("123456");
    expect(totpCodeSchema.safeParse("12345").success).toBe(false);
    expect(totpCodeSchema.safeParse("12345a").success).toBe(false);
  });

  it("accepts only invite and recovery links", () => {
    expect(emailLinkSchema.safeParse({ token_hash: "abc", type: "invite" }).success).toBe(true);
    expect(emailLinkSchema.safeParse({ token_hash: "abc", type: "recovery" }).success).toBe(true);
    expect(emailLinkSchema.safeParse({ token_hash: "abc", type: "email_change" }).success).toBe(false);
    expect(emailLinkSchema.safeParse({ token_hash: "", type: "invite" }).success).toBe(false);
  });
});

describe("authErrorMessage", () => {
  it("maps rate limits before codes", () => {
    expect(authErrorMessage({ status: 429, code: "invalid_credentials" })).toBe(
      "För många försök. Vänta en stund och försök igen.",
    );
  });

  it("does not reveal whether an account exists", () => {
    expect(authErrorMessage({ status: 400, code: "invalid_credentials" })).toBe("Fel e-postadress eller lösenord.");
    expect(authErrorMessage({ status: 400, code: "user_not_found" })).toBe("Något gick fel. Försök igen.");
  });
});
