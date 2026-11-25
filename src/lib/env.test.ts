import { describe, expect, it } from "vitest";
import { parseEnv, publicEnvSchema, serverEnvSchema } from "./env";

const validPublic = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abc123",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
};

describe("parseEnv", () => {
  it("accepts valid public variables", () => {
    expect(parseEnv(publicEnvSchema, validPublic)).toEqual(validPublic);
  });

  it("names every missing variable", () => {
    expect(() => parseEnv(publicEnvSchema, {})).toThrow(
      "NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SITE_URL",
    );
  });

  it("rejects legacy anon/service_role JWT keys", () => {
    const legacyJwt = "eyJhbGciOiJIUzI1NiJ9.legacy.key";
    expect(() =>
      parseEnv(publicEnvSchema, { ...validPublic, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: legacyJwt }),
    ).toThrow("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
    expect(() => parseEnv(serverEnvSchema, { SUPABASE_SECRET_KEY: legacyJwt })).toThrow(
      "SUPABASE_SECRET_KEY",
    );
  });

  it("never includes the invalid value in the error message", () => {
    const leaked = "not-a-real-secret-but-must-not-appear";
    expect(() => parseEnv(serverEnvSchema, { SUPABASE_SECRET_KEY: leaked })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(leaked) }),
    );
  });
});
