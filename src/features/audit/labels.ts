// Add each new audited table here so the log never shows raw table names.
export const auditTableLabels = {
  companies: "Företag",
  company_modules: "Moduler",
  profiles: "Användare",
  head_admins: "Huvudadministratörer",
  company_admins: "Företagsadministratörer",
  departments: "Avdelningar",
  employees: "Anställda",
  assets: "Utrustning",
  asset_assignments: "Utlämningar",
  software_catalog: "Programvarukatalog",
  software_subscriptions: "Programvaruabonnemang",
  software_assignments: "Licenstilldelningar",
  vehicles: "Fordon",
  vehicle_assignments: "Fordonsutlämningar",
  phone_subscriptions: "Mobilabonnemang",
  phone_subscription_assignments: "Telefonnummer, innehavare",
  responsibilities: "Ansvariga",
} as const;

export type AuditTable = keyof typeof auditTableLabels;

export const auditActionLabels = {
  insert: "Skapad",
  update: "Ändrad",
  delete: "Borttagen",
} as const;

export type AuditAction = keyof typeof auditActionLabels;

export function auditTableLabel(table: string): string {
  return (auditTableLabels as Record<string, string>)[table] ?? table;
}

export function auditActionLabel(action: string): string {
  return (auditActionLabels as Record<string, string>)[action] ?? action;
}
