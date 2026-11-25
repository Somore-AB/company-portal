import { describe, expect, it } from "vitest";
import { catalogSchema, subscriptionSchema } from "./schemas";

const validSubscription = {
  softwareId: "00000000-0000-4000-8000-000000000001",
  planName: "",
  licensingModel: "per_seat",
  totalSeats: "10",
  cost: "1 200,00",
  billingPeriod: "monthly",
  renewalDate: "2027-01-01",
  ownerEmployeeId: "",
  status: "active",
  notes: "",
};

describe("catalogSchema", () => {
  it("accepts https links and empty optional fields", () => {
    expect(catalogSchema.parse({ name: " Office ", vendor: "", website: "https://example.se" })).toEqual({
      name: "Office",
      vendor: null,
      website: "https://example.se",
    });
  });

  it("rejects links that are not https, in Swedish", () => {
    for (const website of ["javascript:alert(1)", "http://example.se", "data:text/html,x"]) {
      expect(catalogSchema.safeParse({ name: "X", vendor: "", website }).error?.issues[0]?.message).toBe(
        "Ange en webbadress som börjar med https://.",
      );
    }
  });
});

describe("subscriptionSchema", () => {
  it("parses seats and Swedish amounts", () => {
    const parsed = subscriptionSchema.parse(validSubscription);
    expect(parsed.totalSeats).toBe(10);
    expect(parsed.cost).toBe(1200);
    expect(parsed.ownerEmployeeId).toBeNull();
  });

  it("requires seats for per-seat licensing", () => {
    expect(subscriptionSchema.safeParse({ ...validSubscription, totalSeats: "" }).error?.issues[0]?.message).toBe(
      "Ange antal licenser.",
    );
    expect(subscriptionSchema.safeParse({ ...validSubscription, totalSeats: "0" }).success).toBe(false);
  });

  it("drops seats for company-wide licensing", () => {
    expect(subscriptionSchema.parse({ ...validSubscription, licensingModel: "company_wide" }).totalSeats).toBeNull();
  });
});
