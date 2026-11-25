import type { Database } from "@/types/database";

export type AssetType = Database["public"]["Enums"]["asset_type"];
export type AssetStatus = Database["public"]["Enums"]["asset_status"];
export type AssetOwnership = Database["public"]["Enums"]["asset_ownership"];

export const assetTypeLabels: Record<AssetType, string> = {
  computer: "Dator",
  monitor: "Skärm",
  phone: "Mobiltelefon",
  tablet: "Surfplatta",
  accessory: "Tillbehör",
  tool: "Verktyg",
  measuring_instrument: "Mätinstrument",
  safety_equipment: "Skyddsutrustning",
  key: "Nyckel",
  access_card: "Passerkort",
  workwear: "Arbetskläder",
  other: "Övrigt",
};

export const assetStatusLabels: Record<AssetStatus, string> = {
  in_stock: "I lager",
  assigned: "Utlämnad",
  in_repair: "Under reparation",
  lost: "Förlorad",
  retired: "Utrangerad",
};

export const assetOwnershipLabels: Record<AssetOwnership, string> = {
  owned: "Ägd",
  leased: "Leasad",
  private: "Privat",
};

export const assetTypes = Object.keys(assetTypeLabels) as AssetType[];
export const assetStatuses = Object.keys(assetStatusLabels) as AssetStatus[];
export const assetOwnerships = Object.keys(assetOwnershipLabels) as AssetOwnership[];

// 'assigned' is only set by lending the asset out; the database enforces it.
export const manualAssetStatuses = ["in_stock", "in_repair", "lost", "retired"] as const satisfies readonly AssetStatus[];
export const returnStatuses = ["in_stock", "in_repair", "lost"] as const satisfies readonly AssetStatus[];
