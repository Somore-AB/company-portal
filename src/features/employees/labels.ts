import type { Database } from "@/types/database";

export type EmploymentStatus = Database["public"]["Enums"]["employment_status"];

export const employmentStatusLabels: Record<EmploymentStatus, string> = {
  active: "Aktiv",
  on_leave: "Tjänstledig",
  terminated: "Avslutad",
};

export const employmentStatuses = Object.keys(employmentStatusLabels) as EmploymentStatus[];
