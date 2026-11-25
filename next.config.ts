import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";
import { parseEnv, publicEnvSchema, serverEnvSchema } from "./src/lib/env";

// Content-Security-Policy needs a per-request nonce, so it is set in src/proxy.ts.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

export default function config(phase: string): NextConfig {
  // Fail the build or dev server early, not on the first request.
  // Skipped for other phases (e.g. typegen in CI) that don't need the variables.
  if (phase === PHASE_PRODUCTION_BUILD || phase === PHASE_DEVELOPMENT_SERVER) {
    parseEnv(publicEnvSchema, process.env);
    parseEnv(serverEnvSchema, process.env);
  }

  return {
    poweredByHeader: false,
    // Cache Components is off on purpose: every page reads the session and needs a
    // per-request CSP nonce, and a server cache must never hold RLS-filtered data.
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
    async headers() {
      return [{ source: "/:path*", headers: securityHeaders }];
    },
  };
}
