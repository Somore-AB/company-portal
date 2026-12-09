import { describe, expect, it } from "vitest";
import { linkFormFields, linkSchema } from "./schemas";

const valid = { groupName: " Hemsidor ", name: " Rekyl ", url: " https://app.rekyl.example/v5/1/page/workorderlist?workorderlist_tab=2 " };
const message = (input: object) => linkSchema.safeParse({ ...valid, ...input }).error?.issues[0]?.message;

describe("linkSchema", () => {
  it("trims values and keeps a normal address with its parameters", () => {
    expect(linkSchema.parse(valid)).toEqual({
      groupName: "Hemsidor",
      name: "Rekyl",
      url: "https://app.rekyl.example/v5/1/page/workorderlist?workorderlist_tab=2",
    });
  });

  it("adds https:// to an address without a scheme", () => {
    expect(linkSchema.parse({ ...valid, url: "www.rexel.example" }).url).toBe("https://www.rexel.example/");
  });

  it("keeps a single-page app route after #", () => {
    expect(linkSchema.parse({ ...valid, url: "https://d2.example/#/home" }).url).toBe("https://d2.example/#/home");
  });

  it("rejects other schemes and addresses with a username or password", () => {
    expect(message({ url: "http://www.example.se" })).toBe("Adressen måste börja med https://.");
    expect(message({ url: "javascript:alert(1)" })).toBe("Ange en giltig adress, t.ex. https://www.exempel.se.");
    expect(message({ url: "ftp://files.example.se" })).toBe("Adressen måste börja med https://.");
    expect(message({ url: "https://user:secret@example.se" })).toBe("Adressen får inte innehålla användarnamn eller lösenord.");
  });

  it("rejects links that carry a login code", () => {
    const login = "Länken ser ut att innehålla en inloggningskod. Ta bort delen efter ? eller # och försök igen.";
    expect(message({ url: "https://preview--x.example.app/auth?__lovable_receipt=mat_abc" })).toBe(login);
    expect(message({ url: "https://app.example.se/?access_token=abc" })).toBe(login);
    expect(message({ url: "https://app.example.se/#access_token=abc&type=bearer" })).toBe(login);
    expect(message({ url: "https://app.example.se/#/callback?session_id=1" })).toBe(login);
    expect(message({ url: "https://app.example.se/login?reason=unauthenticated&next=%2Fportal" })).toBeUndefined();
  });

  it("requires a group, a name and an address, with Swedish messages", () => {
    expect(message({ groupName: " " })).toBe("Ange en grupp, t.ex. Hemsidor.");
    expect(message({ name: "" })).toBe("Ange ett namn på länken.");
    expect(message({ url: "" })).toBe("Ange en adress.");
    expect(message({ name: "a".repeat(101) })).toBe("Namnet får vara högst 100 tecken.");
  });

  it("lists every form field", () => {
    expect([...linkFormFields].sort()).toEqual(Object.keys(valid).sort());
  });
});
