import "server-only";
import { lookup, type LookupAddress } from "node:dns";
import { request } from "node:https";
import type { LookupFunction } from "node:net";
import { googleFaviconUrl, iconCandidates, isBlockedAddress, sniffImageType } from "./icon-utils";

// Fetches a linked site's icon, from the site itself or else from Google's favicon
// service (host name only). The address comes from an admin, so the fetch is
// locked down: https on the default port only, never to a private or local address
// (checked on the resolved IP the socket connects to), at most 3 redirects, small
// size limits and a short overall deadline. Any failure just means no icon.

const PAGE_LIMIT = 512 * 1024;
const ICON_LIMIT = 64 * 1024;
const DEADLINE_MS = 8000;
const FALLBACK_MS = 2000;
const MAX_REDIRECTS = 3;
const USER_AGENT = "Mozilla/5.0 (compatible; Foretagsportal-ikon/1.0)";

const safeLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    const list = addresses as unknown as LookupAddress[];
    if (error) return callback(error, "", 0);
    if (list.length === 0 || list.some((entry) => isBlockedAddress(entry.address))) {
      return callback(Object.assign(new Error("Address not allowed"), { code: "EBLOCKED" }), "", 0);
    }
    // Node asks for all addresses when it tries IPv4 and IPv6 in parallel.
    if (options.all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
    callback(null, list[0]!.address, list[0]!.family);
  });
};

type Fetched = { url: URL; status: number; body: Buffer; truncated: boolean };

function allowedUrl(url: URL): boolean {
  return url.protocol === "https:" && url.port === "" && !url.username && !url.password;
}

function getOnce(url: URL, limit: number, deadline: number): Promise<Fetched & { location?: string }> {
  return new Promise((resolve, reject) => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return reject(new Error("Deadline passed"));
    const req = request(
      url,
      { method: "GET", lookup: safeLookup, headers: { "user-agent": USER_AGENT, accept: "text/html,image/*;q=0.9,*/*;q=0.5" } },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        const finish = (truncated: boolean) =>
          resolve({ url, status: res.statusCode ?? 0, location: res.headers.location, body: Buffer.concat(chunks), truncated });
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > limit) {
            chunks.push(chunk.subarray(0, chunk.length - (size - limit)));
            res.destroy();
            finish(true);
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => finish(false));
        res.on("error", reject);
      },
    );
    const timer = setTimeout(() => req.destroy(new Error("Timed out")), remaining);
    req.on("close", () => clearTimeout(timer));
    req.on("error", reject);
    req.end();
  });
}

async function get(start: URL, limit: number, deadline: number): Promise<Fetched> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!allowedUrl(url)) throw new Error("URL not allowed");
    const response = await getOnce(url, limit, deadline);
    if (response.status >= 300 && response.status < 400 && response.location) {
      url = new URL(response.location, url);
      continue;
    }
    return response;
  }
  throw new Error("Too many redirects");
}

// A data URL for the site's icon, or null when there is none we can use.
export async function fetchIcon(siteUrl: string): Promise<string | null> {
  const deadline = Date.now() + DEADLINE_MS;
  // The site gets most of the time; the rest is kept for the Google fallback.
  const siteDeadline = deadline - FALLBACK_MS;
  const start = new URL(siteUrl);
  try {
    let candidates: URL[];
    try {
      const page = await get(start, PAGE_LIMIT, siteDeadline);
      candidates = iconCandidates(page.url, page.status === 200 ? page.body.toString("utf8") : "");
    } catch {
      candidates = iconCandidates(start, "");
    }
    const attempts = [
      ...candidates.slice(0, 4).map((url) => ({ url, deadline: siteDeadline })),
      { url: googleFaviconUrl(start.hostname), deadline },
    ];
    for (const attempt of attempts) {
      try {
        const icon = await get(attempt.url, ICON_LIMIT, attempt.deadline);
        const type = icon.status === 200 && !icon.truncated ? sniffImageType(icon.body) : null;
        if (type) return `data:image/${type};base64,${icon.body.toString("base64")}`;
      } catch {
        // Blocked, timed out or not an image: try the next one.
      }
    }
    return null;
  } catch (error) {
    // Host only: the rest of the address may be private.
    console.warn("Link icon fetch failed", { host: start.host, message: error instanceof Error ? error.message : String(error) });
    return null;
  }
}
