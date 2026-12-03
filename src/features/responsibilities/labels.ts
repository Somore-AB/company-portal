import { moduleLabels, type CompanyModule } from "@/features/companies/labels";
import type { Database } from "@/types/database";

export type ResponsibilityArea = Database["public"]["Enums"]["responsibility_area"];
export type FixedArea = Exclude<ResponsibilityArea, "other">;

export const fixedAreaLabels: Record<FixedArea, string> = {
  employees: "Anställda",
  ...moduleLabels,
};

// Built-in order, used until a Head Admin moves something: the order the company
// tabs have always had, so the menu doesn't jump at the first ▲/▼. Anställda has no
// module and is always shown; qualifications has no tab yet.
export const fixedAreas: FixedArea[] = [
  "employees",
  "it_equipment",
  "tools",
  "keys",
  "access_cards",
  "phones",
  "vehicles",
  "software",
  "qualifications",
];

export function isAreaEnabled(area: FixedArea, modules: readonly CompanyModule[]): boolean {
  return area === "employees" || modules.includes(area);
}

// Key in area_positions: the fixed area itself, or "custom:<lower-cased name>".
export function customAreaKey(name: string): string {
  return `custom:${name.toLocaleLowerCase("sv")}`;
}

// Sorts by the saved order; items without a saved position keep their built-in
// order after those that have one.
export function sortByPosition<T>(items: readonly T[], keyOf: (item: T) => string, positions: ReadonlyMap<string, number>): T[] {
  return items
    .map((item, index) => ({ item, index, position: positions.get(keyOf(item)) ?? Number.POSITIVE_INFINITY }))
    .sort((a, b) => a.position - b.position || a.index - b.index)
    .map(({ item }) => item);
}
