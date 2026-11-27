export type AdminRole = "head_admin" | "company_admin";

export const roleLabels: Record<AdminRole, string> = {
  head_admin: "Huvudadministratör",
  company_admin: "Företagsadministratör",
};

export type AdminUserStatus = "active" | "temporary_password" | "deactivated";

export const userStatusLabels: Record<AdminUserStatus, string> = {
  active: "Aktiv",
  // Has not yet replaced the temporary password a Head Admin handed over.
  temporary_password: "Tillfälligt lösenord",
  deactivated: "Avaktiverad",
};
