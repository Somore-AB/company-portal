import type { Database } from "@/types/database";

export type CompanyModule = Database["public"]["Enums"]["company_module"];

export const moduleLabels: Record<CompanyModule, string> = {
  vehicles: "Fordon",
  it_equipment: "IT-utrustning",
  phones: "Telefoni",
  software: "Programvara och licenser",
  keys: "Nycklar",
  access_cards: "Passerkort",
  tools: "Verktyg",
  qualifications: "Behörigheter och certifikat",
};
