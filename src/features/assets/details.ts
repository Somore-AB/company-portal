import { z } from "zod";
import type { AssetType } from "./labels";

// Type-specific fields stored in assets.details. Schemas are strict, so nothing
// else can be stored there. Never store codes, PINs or alarm codes (spec §4).

type FieldKind = "text" | "date" | "number";
export type DetailField = { key: string; label: string; kind: FieldKind; hint?: string };

const strict = <Shape extends z.ZodRawShape>(shape: Shape) =>
  z.strictObject(shape, {
    error: (issue) => (issue.code === "unrecognized_keys" ? "Okänt fält i detaljerna." : undefined),
  });

const text = (max: number) =>
  z.string().trim().max(max, `Högst ${max} tecken.`).optional();

const imei = z
  .string()
  .trim()
  .regex(/^\d{15}$/, "IMEI ska vara 15 siffror.")
  .optional();

const phoneFields: DetailField[] = [{ key: "imei", label: "IMEI", kind: "text" }];
const phoneSchema = strict({ imei });

export const detailFields: Record<AssetType, DetailField[]> = {
  computer: [
    { key: "os", label: "Operativsystem", kind: "text" },
    { key: "cpu", label: "Processor", kind: "text" },
    { key: "ram", label: "Minne (RAM)", kind: "text" },
  ],
  monitor: [],
  phone: phoneFields,
  tablet: phoneFields,
  accessory: [],
  tool: [],
  measuring_instrument: [{ key: "calibration_due", label: "Nästa kalibrering", kind: "date" }],
  safety_equipment: [],
  key: [
    { key: "key_system", label: "Låssystem", kind: "text" },
    { key: "property", label: "Fastighet", kind: "text" },
    { key: "copy_number", label: "Exemplar nr", kind: "number" },
  ],
  access_card: [
    { key: "access_system", label: "Passersystem", kind: "text" },
    { key: "card_number", label: "Kortnummer", kind: "text", hint: "Kortets nummer, aldrig kod eller PIN." },
  ],
  workwear: [],
  other: [],
};

const empty = strict({});

export type Details = Record<string, string | number | undefined>;

export const detailSchemas: Record<AssetType, z.ZodType<Details>> = {
  computer: strict({ os: text(100), cpu: text(100), ram: text(50) }),
  monitor: empty,
  phone: phoneSchema,
  tablet: phoneSchema,
  accessory: empty,
  tool: empty,
  measuring_instrument: strict({
    calibration_due: z.iso.date("Ange datum som ÅÅÅÅ-MM-DD.").optional(),
  }),
  safety_equipment: empty,
  key: strict({
    key_system: text(100),
    property: text(200),
    copy_number: z.coerce
      .number("Ange ett heltal.")
      .int("Ange ett heltal.")
      .min(1, "Exemplar nr måste vara minst 1.")
      .max(100_000, "Exemplar nr är för stort.")
      .optional(),
  }),
  access_card: strict({ access_system: text(100), card_number: text(50) }),
  workwear: empty,
  other: empty,
};

// Form fields are named "details.<key>"; empty values are left out.
export function readDetails(formData: FormData): Record<string, string> {
  const raw: Record<string, string> = {};
  for (const [name, value] of formData.entries()) {
    if (!name.startsWith("details.") || typeof value !== "string") continue;
    const trimmed = value.trim();
    if (trimmed !== "") raw[name.slice("details.".length)] = trimmed;
  }
  return raw;
}
