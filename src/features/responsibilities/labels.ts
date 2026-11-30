import { moduleLabels, type CompanyModule } from "@/features/companies/labels";
import type { Database } from "@/types/database";

export type ResponsibilityArea = Database["public"]["Enums"]["responsibility_area"];
export type FixedArea = Exclude<ResponsibilityArea, "other">;

export const fixedAreaLabels: Record<FixedArea, string> = {
  employees: "Anställda",
  ...moduleLabels,
};

// Display order on the Ansvariga page. Anställda has no module and is always shown.
export const fixedAreas = Object.keys(fixedAreaLabels) as FixedArea[];

export function isAreaEnabled(area: FixedArea, modules: readonly CompanyModule[]): boolean {
  return area === "employees" || modules.includes(area);
}
