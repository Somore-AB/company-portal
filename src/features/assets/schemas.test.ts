import { describe, expect, it } from "vitest";
import { enabledCategories, typesOf } from "./categories";
import { detailFields, detailSchemas, readDetails } from "./details";
import { assetTypes } from "./labels";
import { assetListQuerySchema, assetSchema } from "./schemas";

const valid = {
  assetTag: " IT-001 ",
  assetType: "computer",
  name: "Laptop",
  brand: "",
  model: "",
  serialNumber: "",
  ownership: "owned",
  status: "in_stock",
  purchaseDate: "",
  purchaseCost: "12 345,50",
  supplier: "",
  warrantyUntil: "",
  nextInspectionDate: "",
  notes: "",
};

describe("assetSchema", () => {
  it("parses Swedish amounts and trims", () => {
    const parsed = assetSchema.parse(valid);
    expect(parsed.assetTag).toBe("IT-001");
    expect(parsed.purchaseCost).toBe(12345.5);
    expect(parsed.brand).toBeNull();
  });

  it("rejects bad amounts and the assigned status in Swedish", () => {
    expect(assetSchema.safeParse({ ...valid, purchaseCost: "12,345" }).success).toBe(false);
    expect(assetSchema.safeParse({ ...valid, purchaseCost: "-5" }).error?.issues[0]?.message).toBe(
      "Ange ett belopp, t.ex. 12 345,50.",
    );
    expect(assetSchema.safeParse({ ...valid, status: "assigned" }).error?.issues[0]?.message).toBe("Välj en status.");
  });

  it("allows status to be absent for lent-out assets", () => {
    expect(assetSchema.parse({ ...valid, status: undefined }).status).toBeUndefined();
  });
});

describe("details", () => {
  it("has a schema and field list for every asset type, with matching keys", () => {
    for (const type of assetTypes) {
      const keys = detailFields[type].map((field) => field.key);
      const sample = Object.fromEntries(keys.map((key) => [key, undefined]));
      expect(detailSchemas[type].safeParse(sample).success).toBe(true);
    }
  });

  it("rejects fields that don't belong to the type, so nothing else can be stored", () => {
    expect(detailSchemas.key.safeParse({ alarm_code: "1234" }).error?.issues[0]?.message).toBe(
      "Okänt fält i detaljerna.",
    );
    expect(detailSchemas.tool.safeParse({ pin: "0000" }).success).toBe(false);
  });

  it("validates type-specific values", () => {
    expect(detailSchemas.phone.safeParse({ imei: "123" }).error?.issues[0]?.message).toBe("IMEI ska vara 15 siffror.");
    expect(detailSchemas.key.parse({ copy_number: "3" })).toEqual({ copy_number: 3 });
  });

  it("reads only non-empty details.* form fields", () => {
    const form = new FormData();
    form.set("details.os", " Windows 11 ");
    form.set("details.cpu", "");
    form.set("name", "Laptop");
    expect(readDetails(form)).toEqual({ os: "Windows 11" });
  });
});

describe("categories", () => {
  it("shows module sections only when enabled, and 'other' always", () => {
    const slugs = enabledCategories(["keys"]).map((category) => category.slug);
    expect(slugs).toEqual(["keys", "other"]);
    expect(typesOf(enabledCategories(["keys"]))).toEqual(["key", "workwear", "other"]);
  });

  it("covers every asset type exactly once", () => {
    const all = typesOf(enabledCategories(["it_equipment", "phones", "tools", "keys", "access_cards"]));
    expect([...all].sort()).toEqual([...assetTypes].sort());
  });
});

describe("assetListQuerySchema", () => {
  it("falls back to defaults for invalid parameters", () => {
    expect(assetListQuerySchema.parse({ type: "car", status: "x", page: "0" })).toMatchObject({
      type: undefined,
      status: undefined,
      page: 1,
    });
  });
});
