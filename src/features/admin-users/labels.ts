export type AdminRole = "head_admin" | "company_admin";

export const roleLabels: Record<AdminRole, string> = {
  head_admin: "Huvudadministratör",
  company_admin: "Företagsadministratör",
};
