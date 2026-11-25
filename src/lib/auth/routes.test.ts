import { describe, expect, it } from "vitest";
import { isAal1Path, isPublicPath, safeNextPath } from "./routes";

describe("route groups", () => {
  it("matches whole path segments only", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/auth/confirm")).toBe(true);
    expect(isPublicPath("/login-admin")).toBe(false);
    expect(isPublicPath("/")).toBe(false);
    expect(isAal1Path("/mfa")).toBe(true);
    expect(isAal1Path("/mfa-bypass")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("allows only fixed destinations", () => {
    expect(safeNextPath("/set-password")).toBe("/set-password");
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/admin")).toBe("/");
    expect(safeNextPath(null)).toBe("/");
  });
});
