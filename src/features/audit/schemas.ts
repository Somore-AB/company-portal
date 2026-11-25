import { z } from "zod";
import { auditActionLabels, auditTableLabels, type AuditAction, type AuditTable } from "./labels";

const tables = Object.keys(auditTableLabels) as [AuditTable, ...AuditTable[]];
const actions = Object.keys(auditActionLabels) as [AuditAction, ...AuditAction[]];

// Invalid query parameters fall back to defaults instead of failing the page.
export const auditQuerySchema = z.object({
  company: z.uuid().optional().catch(undefined),
  table: z.enum(tables).optional().catch(undefined),
  action: z.enum(actions).optional().catch(undefined),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

export type AuditQuery = z.infer<typeof auditQuerySchema>;

type Json = unknown;
export type FieldChange = { field: string; before: Json; after: Json };

// Bookkeeping columns that change on every write and say nothing to a reader.
const IGNORED_FIELDS = new Set(["updated_at", "search_text"]);

export function changedFields(oldData: Json, newData: Json): FieldChange[] {
  const before = (oldData ?? {}) as Record<string, Json>;
  const after = (newData ?? {}) as Record<string, Json>;
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((f) => !IGNORED_FIELDS.has(f));
  return fields
    .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map((field) => ({ field, before: before[field] ?? null, after: after[field] ?? null }));
}
