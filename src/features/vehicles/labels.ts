import type { AssetStatus } from "@/features/assets/labels";
import type { Database } from "@/types/database";

export type FuelType = Database["public"]["Enums"]["fuel_type"];

export const fuelTypeLabels: Record<FuelType, string> = {
  petrol: "Bensin",
  diesel: "Diesel",
  electric: "El",
  hybrid: "Elhybrid",
  plugin_hybrid: "Laddhybrid",
  gas: "Gas",
  other: "Övrigt",
};

export const fuelTypes = Object.keys(fuelTypeLabels) as FuelType[];

// Vehicles share the asset status values but are described differently.
export const vehicleStatusLabels: Record<AssetStatus, string> = {
  in_stock: "Tillgänglig",
  assigned: "Utlämnad",
  in_repair: "På verkstad",
  lost: "Stulen/förlorad",
  retired: "Avyttrad",
};
