import { z } from "zod";
import { employmentStatuses } from "./labels";

// Form fields arrive as strings; empty optional fields become null.
const emptyToNull = (value: string) => (value === "" ? null : value);

const optionalText = (max: number, tooLong: string) => z.string().trim().max(max, tooLong).transform(emptyToNull);

const optionalId = z.string().trim().transform(emptyToNull).pipe(z.uuid("Ogiltigt val.").nullable());

const optionalDate = z
  .string()
  .trim()
  .transform(emptyToNull)
  .pipe(z.iso.date("Ange datum som ÅÅÅÅ-MM-DD.").nullable());

export const employeeSchema = z
  .object({
    employeeNumber: z
      .string()
      .trim()
      .min(1, "Ange anställningsnummer.")
      .max(50, "Anställningsnumret får vara högst 50 tecken."),
    firstName: z.string().trim().min(1, "Ange förnamn.").max(100, "Förnamnet får vara högst 100 tecken."),
    lastName: z.string().trim().min(1, "Ange efternamn.").max(100, "Efternamnet får vara högst 100 tecken."),
    workEmail: z
      .string()
      .trim()
      .transform(emptyToNull)
      .pipe(z.email("Ange en giltig e-postadress.").max(254, "E-postadressen är för lång.").nullable()),
    workPhone: optionalText(50, "Telefonnumret får vara högst 50 tecken."),
    jobTitle: optionalText(200, "Befattningen får vara högst 200 tecken."),
    departmentId: optionalId,
    managerId: optionalId,
    employmentStatus: z.enum(employmentStatuses, { error: "Välj en status." }),
    startDate: optionalDate,
    endDate: optionalDate,
    notes: optionalText(5000, "Anteckningarna får vara högst 5 000 tecken."),
  })
  .refine((data) => !data.startDate || !data.endDate || data.endDate >= data.startDate, {
    message: "Slutdatum kan inte vara före startdatum.",
    path: ["endDate"],
  });

export type EmployeeInput = z.infer<typeof employeeSchema>;
export const employeeFormFields = Object.keys(employeeSchema.shape) as (keyof EmployeeInput)[];

// Invalid query parameters fall back to defaults instead of failing the page.
export const employeeListQuerySchema = z.object({
  q: z.string().trim().max(100).catch(""),
  status: z.enum(employmentStatuses).optional().catch(undefined),
  department: z.uuid().optional().catch(undefined),
  archived: z.literal("1").optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

export type EmployeeListQuery = z.infer<typeof employeeListQuerySchema>;

export const departmentSchema = z.object({
  name: z.string().trim().min(1, "Ange ett namn.").max(200, "Namnet får vara högst 200 tecken."),
});

// Escapes LIKE wildcards so user input is matched literally.
export function containsPattern(text: string): string {
  return `%${text.toLocaleLowerCase("sv").replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
