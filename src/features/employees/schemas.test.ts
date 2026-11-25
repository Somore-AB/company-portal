import { describe, expect, it } from "vitest";
import { containsPattern, employeeFormFields, employeeListQuerySchema, employeeSchema } from "./schemas";

const valid = {
  employeeNumber: " E-1 ",
  firstName: "Åsa",
  lastName: "Öberg",
  workEmail: "",
  workPhone: "",
  jobTitle: "Elektriker",
  departmentId: "",
  managerId: "",
  employmentStatus: "active",
  startDate: "2026-01-15",
  endDate: "",
  notes: "",
};

describe("employeeSchema", () => {
  it("trims values and turns empty optional fields into null", () => {
    expect(employeeSchema.parse(valid)).toEqual({
      employeeNumber: "E-1",
      firstName: "Åsa",
      lastName: "Öberg",
      workEmail: null,
      workPhone: null,
      jobTitle: "Elektriker",
      departmentId: null,
      managerId: null,
      employmentStatus: "active",
      startDate: "2026-01-15",
      endDate: null,
      notes: null,
    });
  });

  it("reports Swedish messages", () => {
    const messages = (input: object) => employeeSchema.safeParse({ ...valid, ...input }).error?.issues[0]?.message;
    expect(messages({ firstName: " " })).toBe("Ange förnamn.");
    expect(messages({ workEmail: "nope" })).toBe("Ange en giltig e-postadress.");
    expect(messages({ startDate: "15/1/2026" })).toBe("Ange datum som ÅÅÅÅ-MM-DD.");
    expect(messages({ employmentStatus: "fired" })).toBe("Välj en status.");
    expect(messages({ departmentId: "x" })).toBe("Ogiltigt val.");
    expect(messages({ endDate: "2026-01-01" })).toBe("Slutdatum kan inte vara före startdatum.");
  });

  it("lists every form field", () => {
    expect(employeeFormFields.sort()).toEqual(Object.keys(valid).sort());
  });
});

describe("employeeListQuerySchema", () => {
  it("falls back to defaults for invalid parameters", () => {
    expect(employeeListQuerySchema.parse({ q: ["a", "b"], status: "x", department: "1", archived: "yes", page: "-3" })).toEqual({
      q: "",
      status: undefined,
      department: undefined,
      archived: undefined,
      page: 1,
    });
  });

  it("accepts valid parameters", () => {
    expect(
      employeeListQuerySchema.parse({ q: " berg ", status: "on_leave", archived: "1", page: "3" }),
    ).toMatchObject({ q: "berg", status: "on_leave", archived: "1", page: 3 });
  });
});

describe("containsPattern", () => {
  it("lower-cases and escapes wildcards", () => {
    expect(containsPattern("ÖBERG")).toBe("%öberg%");
    expect(containsPattern("50%_a\\b")).toBe("%50\\%\\_a\\\\b%");
  });
});
