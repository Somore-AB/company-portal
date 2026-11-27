// Route groups for redirects. These are UX only; the database enforces access.

const PUBLIC_PATHS = ["/login", "/auth/confirm"];

// Reachable with a password-only (aal1) session, so users can finish MFA or set a password.
const AAL1_PATHS = ["/mfa", "/set-password"];

function matches(pathname: string, paths: string[]): boolean {
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function isPublicPath(pathname: string): boolean {
  return matches(pathname, PUBLIC_PATHS);
}

export function isAal1Path(pathname: string): boolean {
  return matches(pathname, AAL1_PATHS);
}

// Set by a Head Admin (server-only app_metadata) on accounts with a temporary password.
// The database also refuses all data to such sessions (private.is_mfa_session).
export function mustChangePassword(claims: { app_metadata?: unknown } | null | undefined): boolean {
  const metadata = claims?.app_metadata;
  return typeof metadata === "object" && metadata !== null && "must_change_password" in metadata
    ? (metadata as { must_change_password?: unknown }).must_change_password === true
    : false;
}

// Only fixed destinations are allowed after MFA, so the parameter can't become an open redirect.
export type NextPath = "/" | "/set-password";

export function safeNextPath(value: unknown): NextPath {
  return value === "/set-password" ? "/set-password" : "/";
}
