import { describe, expect, it } from "vitest";
import { inviteSchema } from "./schemas";

const companyA = "00000000-0000-4000-8000-000000000001";
const companyB = "00000000-0000-4000-8000-000000000002";

describe("inviteSchema", () => {
  it("accepts a head admin and drops company ids", () => {
    const result = inviteSchema.parse({
      email: "anna@example.se",
      fullName: " Anna Andersson ",
      role: "head_admin",
      companyIds: [companyA],
    });
    expect(result).toEqual({ email: "anna@example.se", fullName: "Anna Andersson", role: "head_admin" });
  });

  it("requires at least one company for a company admin and removes duplicates", () => {
    const base = { email: "b@example.se", fullName: "B", role: "company_admin" };
    expect(inviteSchema.safeParse({ ...base, companyIds: [] }).error?.issues[0]?.message).toBe(
      "Välj minst ett företag.",
    );
    expect(inviteSchema.safeParse({ ...base, companyIds: ["not-a-uuid"] }).success).toBe(false);
    const parsed = inviteSchema.parse({ ...base, companyIds: [companyA, companyB, companyA] });
    expect(parsed.role === "company_admin" && parsed.companyIds).toEqual([companyA, companyB]);
  });

  it("rejects unknown roles in Swedish", () => {
    const result = inviteSchema.safeParse({ email: "c@example.se", fullName: "C", role: "owner" });
    expect(result.error?.issues[0]?.message).toBe("Välj en roll.");
  });
});
