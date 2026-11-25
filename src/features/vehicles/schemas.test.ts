import { describe, expect, it } from "vitest";
import { phoneSubscriptionSchema } from "@/features/phones/schemas";
import { normalizeRegistration, vehicleSchema } from "./schemas";

const vehicle = {
  registrationNumber: "abc 123",
  make: "Volvo",
  model: "",
  modelYear: "2024",
  fuelType: "",
  ownership: "leased",
  leaseEndDate: "",
  insurer: "",
  insuranceRenewalDate: "",
  nextInspectionDate: "",
  mileage: "12 500",
  status: "in_stock",
  fuelCardRef: "",
  notes: "",
};

describe("vehicleSchema", () => {
  it("normalizes registration numbers like the database", () => {
    expect(normalizeRegistration("abc-123 ")).toBe("ABC123");
    const parsed = vehicleSchema.parse(vehicle);
    expect(parsed.registrationNumber).toBe("ABC123");
    expect(parsed.mileage).toBe(12500);
    expect(parsed.modelYear).toBe(2024);
    expect(parsed.fuelType).toBeNull();
  });

  it("reports Swedish messages", () => {
    const message = (input: object) => vehicleSchema.safeParse({ ...vehicle, ...input }).error?.issues[0]?.message;
    expect(message({ registrationNumber: "-" })).toBe("Ange ett registreringsnummer, t.ex. ABC 123.");
    expect(message({ modelYear: "1800" })).toBe("Ange ett årtal mellan 1950 och 2100.");
    expect(message({ mileage: "12.5" })).toBe("Ange mätarställning i hela km.");
  });
});

describe("phoneSubscriptionSchema", () => {
  const phone = {
    phoneNumber: "070-123 45 67",
    operator: "Telia",
    planName: "",
    dataAllowance: "",
    simType: "esim",
    monthlyCost: "299",
    contractStart: "2026-01-01",
    contractEnd: "2027-12-31",
    status: "active",
    notes: "",
  };

  it("stores Swedish numbers in E.164", () => {
    expect(phoneSubscriptionSchema.parse(phone).phoneNumber).toBe("+46701234567");
  });

  it("rejects invalid numbers and reversed contract dates", () => {
    expect(phoneSubscriptionSchema.safeParse({ ...phone, phoneNumber: "abc" }).error?.issues[0]?.message).toBe(
      "Ange ett telefonnummer, t.ex. 070-123 45 67.",
    );
    expect(
      phoneSubscriptionSchema.safeParse({ ...phone, contractEnd: "2025-01-01" }).error?.issues[0]?.message,
    ).toBe("Avtalet kan inte sluta före det börjar.");
  });
});
