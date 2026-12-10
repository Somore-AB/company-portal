import { describe, expect, it } from "vitest";
import { googleFaviconUrl, iconCandidates, isBlockedAddress, sniffImageType } from "./icon-utils";

describe("isBlockedAddress", () => {
  it("blocks local, private and metadata addresses", () => {
    for (const address of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "not-an-ip"]) {
      expect(isBlockedAddress(address), address).toBe(true);
    }
  });

  it("allows public addresses", () => {
    for (const address of ["93.184.216.34", "8.8.8.8", "2606:4700::6810:84e5"]) {
      expect(isBlockedAddress(address), address).toBe(false);
    }
  });
});

describe("sniffImageType", () => {
  const bytes = (...values: number[]) => new Uint8Array(values);
  const text = (value: string) => new TextEncoder().encode(value);

  it("recognises raster formats by their first bytes", () => {
    expect(sniffImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe("png");
    expect(sniffImageType(bytes(0, 0, 1, 0, 1))).toBe("x-icon");
    expect(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("jpeg");
    expect(sniffImageType(text("GIF89a..."))).toBe("gif");
    expect(sniffImageType(text("RIFF\0\0\0\0WEBPVP8 "))).toBe("webp");
  });

  it("refuses SVG, HTML and anything else", () => {
    expect(sniffImageType(text("<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>"))).toBeNull();
    expect(sniffImageType(text("<!doctype html>"))).toBeNull();
    expect(sniffImageType(bytes())).toBeNull();
  });
});

describe("iconCandidates", () => {
  const page = new URL("https://app.example.se/v5/1/page");

  it("prefers a 32–64 px icon, then apple-touch-icon, and always ends with /favicon.ico", () => {
    const html = `
      <link rel="apple-touch-icon" href="/apple.png">
      <link rel="icon" type="image/png" sizes="16x16" href="/16.png">
      <link rel="icon" type="image/png" sizes="32x32" href="icons/32.png?v=1&amp;x=2">
      <link rel="icon" type="image/svg+xml" href="/icon.svg">
      <link rel="stylesheet" href="/style.css">`;
    expect(iconCandidates(page, html).map((url) => url.href)).toEqual([
      "https://app.example.se/v5/1/icons/32.png?v=1&x=2",
      "https://app.example.se/apple.png",
      "https://app.example.se/16.png",
      "https://app.example.se/favicon.ico",
    ]);
  });

  it("skips non-https icons and falls back to /favicon.ico", () => {
    expect(iconCandidates(page, `<link rel="shortcut icon" href="http://cdn.example.se/f.ico">`).map((url) => url.href)).toEqual([
      "https://app.example.se/favicon.ico",
    ]);
  });
});

describe("googleFaviconUrl", () => {
  it("sends only the host name, encoded", () => {
    expect(googleFaviconUrl("www.rexel.se").href).toBe("https://www.google.com/s2/favicons?domain=www.rexel.se&sz=64");
    expect(googleFaviconUrl("a.se&sz=1").searchParams.get("domain")).toBe("a.se&sz=1");
  });
});
