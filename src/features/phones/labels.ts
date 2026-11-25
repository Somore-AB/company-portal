import type { Database } from "@/types/database";

export type SimType = Database["public"]["Enums"]["sim_type"];

export const simTypeLabels: Record<SimType, string> = {
  sim: "SIM-kort",
  esim: "eSIM",
};

export const simTypes = Object.keys(simTypeLabels) as SimType[];
