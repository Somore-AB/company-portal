import { BlockList, isIP } from "node:net";

// Addresses the icon fetcher must never connect to: this machine, private networks,
// cloud metadata (169.254.169.254) and other non-public ranges. Checked on the
// address the connection actually uses, so DNS tricks can't get around it.
// Separate lists: a BlockList also matches IPv4 addresses against its IPv6 rules.
const blockedV4 = new BlockList();
const blockedV6 = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  blockedV4.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [
  ["::", 127],
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001:db8::", 32],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blockedV6.addSubnet(network, prefix, "ipv6");
}

export function isBlockedAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return blockedV4.check(address, "ipv4");
  if (version !== 6) return true;
  // IPv4-mapped IPv6 (::ffff:a.b.c.d) is checked as the IPv4 address it stands for.
  const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (mapped) return blockedV4.check(mapped, "ipv4");
  if (address.toLowerCase().startsWith("::ffff:")) return true;
  return blockedV6.check(address, "ipv6");
}

export type IconType = "png" | "x-icon" | "jpeg" | "gif" | "webp";

// The image type from the file's first bytes; servers often send the wrong
// Content-Type for .ico files. SVG and anything else is refused.
export function sniffImageType(bytes: Uint8Array): IconType | null {
  const starts = (...values: number[]) => values.every((value, index) => bytes[index] === value);
  const ascii = (from: number, text: string) =>
    [...text].every((char, index) => bytes[from + index] === char.charCodeAt(0));
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (starts(0x00, 0x00, 0x01, 0x00)) return "x-icon";
  if (starts(0xff, 0xd8, 0xff)) return "jpeg";
  if (ascii(0, "GIF87a") || ascii(0, "GIF89a")) return "gif";
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "webp";
  return null;
}

const attribute = (tag: string, name: string) =>
  tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(1).find((v) => v !== undefined);

const decodeEntities = (value: string) =>
  value.replaceAll("&amp;", "&").replaceAll("&#38;", "&").replaceAll("&quot;", '"').replaceAll("&#39;", "'");

// Icon addresses to try, best first: a declared icon around 32–64 px, then the
// larger apple-touch-icon, then /favicon.ico. https only; SVG icons are skipped.
export function iconCandidates(pageUrl: URL, html: string): URL[] {
  const declared: { url: URL; score: number }[] = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = attribute(tag, "rel")?.toLowerCase().split(/\s+/) ?? [];
    const href = attribute(tag, "href");
    if (!href || !(rel.includes("icon") || rel.includes("apple-touch-icon"))) continue;
    const type = attribute(tag, "type")?.toLowerCase() ?? "";
    let url: URL;
    try {
      url = new URL(decodeEntities(href), pageUrl);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" || type.includes("svg") || url.pathname.toLowerCase().endsWith(".svg")) continue;
    const size = Number(attribute(tag, "sizes")?.match(/(\d+)x\d+/i)?.[1] ?? (rel.includes("apple-touch-icon") ? 180 : 32));
    // Prefer 32–64 px: sharp at the tile's size and small to store.
    const score = rel.includes("apple-touch-icon") ? 2 : size >= 32 && size <= 64 ? 0 : size > 64 ? 1 : 3;
    declared.push({ url, score });
  }
  declared.sort((a, b) => a.score - b.score);
  const candidates = declared.map(({ url }) => url);
  candidates.push(new URL("/favicon.ico", pageUrl.origin));
  return candidates.filter((url, index) => candidates.findIndex((other) => other.href === url.href) === index);
}

// Google's public favicon service, used when the site itself won't give us its icon.
// Only the host name is sent. It answers 404 when it has no icon for the site.
export function googleFaviconUrl(hostname: string): URL {
  return new URL(`https://www.google.com/s2/favicons?${new URLSearchParams({ domain: hostname, sz: "64" })}`);
}
