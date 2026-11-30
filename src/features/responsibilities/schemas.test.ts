import { describe, expect, it } from "vitest";
import { isAreaEnabled } from "./labels";
import { areaResponsibleSchema, customAreaSchema, fixedAreaSchema } from "./schemas";

const userId = "10000000-0000-4000-8000-000000000001";

describe("fixedAreaSchema", () => {
  it("accepts fixed areas and rejects 'other' and unknown values", () => {
    expect(fixedAreaSchema.safeParse("vehicles").success).toBe(true);
    expect(fixedAreaSchema.safeParse("employees").success).toBe(true);
    expect(fixedAreaSchema.safeParse("other").success).toBe(false);
    expect(fixedAreaSchema.safeParse("admins").success).toBe(false);
  });
});

describe("areaResponsibleSchema", () => {
  it("treats an empty choice as clearing the area", () => {
    expect(areaResponsibleSchema.parse({ userId: "", notes: "  " })).toEqual({ userId: null, notes: null });
  });

  it("rejects a value that is not an id", () => {
    const result = areaResponsibleSchema.safeParse({ userId: "x", notes: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Ogiltigt val.");
  });

  it("limits notes to 500 characters", () => {
    expect(areaResponsibleSchema.safeParse({ userId, notes: "a".repeat(501) }).success).toBe(false);
  });
});

describe("customAreaSchema", () => {
  it("trims the name and requires an admin", () => {
    expect(customAreaSchema.parse({ name: " Hemsida ", userId, notes: "" })).toEqual({
      name: "Hemsida",
      userId,
      notes: null,
    });
    expect(customAreaSchema.safeParse({ name: "Hemsida", userId: "", notes: "" }).error?.issues[0]?.message).toBe(
      "Välj en ansvarig.",
    );
  });

  it("requires a name", () => {
    expect(customAreaSchema.safeParse({ name: "  ", userId, notes: "" }).error?.issues[0]?.message).toBe(
      "Ange ett namn på området.",
    );
  });
});

describe("isAreaEnabled", () => {
  it("always shows Anställda and otherwise follows the company's modules", () => {
    expect(isAreaEnabled("employees", [])).toBe(true);
    expect(isAreaEnabled("vehicles", ["vehicles"])).toBe(true);
    expect(isAreaEnabled("tools", ["vehicles"])).toBe(false);
  });
});
