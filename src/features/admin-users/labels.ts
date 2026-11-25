export type AdminRole = "head_admin" | "company_admin";

export const roleLabels: Record<AdminRole, string> = {
  head_admin: "Huvudadministratör",
  company_admin: "Företagsadministratör",
};

export type AdminUserStatus = "active" | "invited" | "deactivated";

export const userStatusLabels: Record<AdminUserStatus, string> = {
  active: "Aktiv",
  invited: "Inbjudan väntar",
  deactivated: "Avaktiverad",
};
