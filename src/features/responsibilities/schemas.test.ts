import { describe, expect, it } from "vitest";
import { isAreaEnabled } from "./labels";
import { areaLabelSchema, cellsSchema, customNameSchema, fixedAreaSchema, readCells } from "./schemas";

const companyA = "20000000-0000-4000-8000-00000000000a";
const companyB = "20000000-0000-4000-8000-00000000000b";
const userId = "10000000-0000-4000-8000-000000000001";

function form(entries: [string, string][]): FormData {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
}

describe("fixedAreaSchema", () => {
  it("accepts fixed areas and rejects 'other' and unknown values", () => {
    expect(fixedAreaSchema.safeParse("vehicles").success).toBe(true);
    expect(fixedAreaSchema.safeParse("employees").success).toBe(true);
    expect(fixedAreaSchema.safeParse("other").success).toBe(false);
    expect(fixedAreaSchema.safeParse("admins").success).toBe(false);
  });
});

describe("readCells + cellsSchema", () => {
  it("reads one cell per company; an empty choice means nobody; Visa only when ticked", () => {
    const cells = cellsSchema.parse(
      readCells(
        form([
          ["name", "Hemsida"],
          [`show_${companyA}`, "1"],
          [`user_${companyA}`, userId],
          [`notes_${companyA}`, " Domän "],
          [`user_${companyB}`, ""],
          [`notes_${companyB}`, ""],
        ]),
      ),
    );
    expect(cells).toEqual([
      { companyId: companyA, show: true, userId, notes: "Domän" },
      { companyId: companyB, show: false, userId: null, notes: null },
    ]);
  });

  it("rejects a forged company id or user id", () => {
    expect(cellsSchema.safeParse(readCells(form([["user_x", userId]]))).error?.issues[0]?.message).toBe("Ogiltig förfrågan.");
    expect(cellsSchema.safeParse(readCells(form([[`user_${companyA}`, "x"]]))).error?.issues[0]?.message).toBe("Ogiltigt val.");
  });

  it("limits notes to 500 characters", () => {
    expect(cellsSchema.safeParse(readCells(form([[`user_${companyA}`, userId], [`notes_${companyA}`, "a".repeat(501)]]))).success).toBe(false);
  });
});

describe("areaLabelSchema", () => {
  it("trims, treats empty as the built-in name and limits the length", () => {
    expect(areaLabelSchema.parse(" Datorer ")).toBe("Datorer");
    expect(areaLabelSchema.parse("   ")).toBeNull();
    expect(areaLabelSchema.safeParse("a".repeat(101)).error?.issues[0]?.message).toBe("Namnet får vara högst 100 tecken.");
  });
});

describe("customNameSchema", () => {
  it("trims and requires a name", () => {
    expect(customNameSchema.parse(" Hemsida ")).toBe("Hemsida");
    expect(customNameSchema.safeParse("  ").error?.issues[0]?.message).toBe("Ange ett namn på området.");
  });
});

describe("isAreaEnabled", () => {
  it("always shows Anställda and otherwise follows the company's modules", () => {
    expect(isAreaEnabled("employees", [])).toBe(true);
    expect(isAreaEnabled("vehicles", ["vehicles"])).toBe(true);
    expect(isAreaEnabled("tools", ["vehicles"])).toBe(false);
  });
});
