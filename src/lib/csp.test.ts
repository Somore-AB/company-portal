import { describe, expect, it } from "vitest";
import { buildCsp, createNonce } from "./csp";

const base = { nonce: "abc123", supabaseUrl: "http://127.0.0.1:54321/some/path" };

function directive(csp: string, name: string): string | undefined {
  return csp.split("; ").find((d) => d.startsWith(`${name} `));
}

describe("buildCsp", () => {
  it("allows scripts only with the nonce", () => {
    const csp = buildCsp({ ...base, isDev: false });
    expect(directive(csp, "script-src")).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
  });

  it("adds unsafe-eval only in development", () => {
    expect(buildCsp({ ...base, isDev: true })).toContain("'unsafe-eval'");
    expect(buildCsp({ ...base, isDev: false })).not.toContain("'unsafe-eval'");
  });

  it("allows connections to the Supabase origin only", () => {
    const csp = buildCsp({ ...base, isDev: false });
    expect(directive(csp, "connect-src")).toBe("connect-src 'self' http://127.0.0.1:54321");
  });

  it("never allows unsafe-inline scripts or framing", () => {
    const csp = buildCsp({ ...base, isDev: true });
    expect(directive(csp, "script-src")).not.toContain("unsafe-inline");
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
  });
});

describe("createNonce", () => {
  it("returns a new base64 value each time", () => {
    const a = createNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(createNonce()).not.toBe(a);
  });
});
