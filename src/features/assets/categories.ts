import type { CompanyModule } from "@/features/companies/labels";
import type { AssetType } from "./labels";

// Menu sections for assets. A section shows when its module is enabled for the
// company; module = null is always shown. This is navigation only: RLS decides access.
export const assetCategories = [
  { slug: "it", module: "it_equipment", label: "IT-utrustning", types: ["computer", "monitor", "tablet", "accessory"] },
  { slug: "phones", module: "phones", label: "Telefoni", types: ["phone"] },
  { slug: "tools", module: "tools", label: "Verktyg", types: ["tool", "measuring_instrument", "safety_equipment"] },
  { slug: "keys", module: "keys", label: "Nycklar", types: ["key"] },
  { slug: "access-cards", module: "access_cards", label: "Passerkort", types: ["access_card"] },
  { slug: "other", module: null, label: "Övrigt", types: ["workwear", "other"] },
] as const satisfies readonly {
  slug: string;
  module: CompanyModule | null;
  label: string;
  types: readonly AssetType[];
}[];

export type AssetCategory = (typeof assetCategories)[number];

export function enabledCategories(modules: readonly CompanyModule[]): AssetCategory[] {
  return assetCategories.filter((category) => category.module === null || modules.includes(category.module));
}

export function typesOf(categories: readonly AssetCategory[]): AssetType[] {
  return categories.flatMap((category) => [...category.types]);
}

export function findCategory(categories: readonly AssetCategory[], slug: unknown): AssetCategory | undefined {
  return categories.find((category) => category.slug === slug);
}
