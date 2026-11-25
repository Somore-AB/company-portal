import { describe, expect, it } from "vitest";
import { auditQuerySchema, changedFields } from "./schemas";

describe("changedFields", () => {
  it("lists only fields that changed, ignoring bookkeeping columns", () => {
    expect(
      changedFields(
        { id: "1", name: "A", updated_at: "t1", search_text: "a" },
        { id: "1", name: "B", updated_at: "t2", search_text: "b" },
      ),
    ).toEqual([{ field: "name", before: "A", after: "B" }]);
  });

  it("treats a missing side as null for inserts and deletes", () => {
    expect(changedFields(null, { name: "A" })).toEqual([{ field: "name", before: null, after: "A" }]);
    expect(changedFields({ name: "A" }, null)).toEqual([{ field: "name", before: "A", after: null }]);
  });
});

describe("auditQuerySchema", () => {
  it("drops invalid filters", () => {
    expect(auditQuerySchema.parse({ table: "auth.users", action: "drop", from: "yesterday", page: "x" })).toEqual({
      company: undefined,
      table: undefined,
      action: undefined,
      from: undefined,
      to: undefined,
      page: 1,
    });
  });

  it("keeps valid filters", () => {
    expect(auditQuerySchema.parse({ table: "employees", action: "update", from: "2026-01-01", page: "2" })).toMatchObject({
      table: "employees",
      action: "update",
      from: "2026-01-01",
      page: 2,
    });
  });
});
