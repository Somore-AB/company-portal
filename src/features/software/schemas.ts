import { z } from "zod";
import { optionalMoney } from "@/lib/money";
import { billingPeriods, licensingModels, subscriptionStatuses } from "./labels";

const emptyToNull = (value: string) => (value === "" ? null : value);
const optionalText = (max: number, tooLong: string) => z.string().trim().max(max, tooLong).transform(emptyToNull);

export const catalogSchema = z.object({
  name: z.string().trim().min(1, "Ange ett namn.").max(200, "Namnet får vara högst 200 tecken."),
  vendor: optionalText(200, "Leverantören får vara högst 200 tecken."),
  // https only, so the link can never run script (also enforced by the database).
  website: z
    .string()
    .trim()
    .transform(emptyToNull)
    .pipe(
      z
        .url({ protocol: /^https$/, error: "Ange en webbadress som börjar med https://." })
        .max(500, "Webbadressen är för lång.")
        .nullable(),
    ),
});

export const subscriptionSchema = z
  .object({
    softwareId: z.uuid("Välj en produkt."),
    planName: optionalText(200, "Planens namn får vara högst 200 tecken."),
    licensingModel: z.enum(licensingModels, { error: "Välj licensmodell." }),
    totalSeats: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d+$/.test(value), "Ange antal licenser som ett heltal.")
      .transform((value) => (value === "" ? null : Number(value)))
      .pipe(
        z
          .number()
          .int()
          .min(1, "Antal licenser måste vara minst 1.")
          .max(100_000, "Antal licenser är för stort.")
          .nullable(),
      ),
    cost: optionalMoney,
    billingPeriod: z.enum(billingPeriods, { error: "Välj betalningsperiod." }),
    renewalDate: z.string().trim().transform(emptyToNull).pipe(z.iso.date("Ange datum som ÅÅÅÅ-MM-DD.").nullable()),
    ownerEmployeeId: z.string().trim().transform(emptyToNull).pipe(z.uuid("Ogiltigt val.").nullable()),
    status: z.enum(subscriptionStatuses, { error: "Välj status." }),
    notes: optionalText(5000, "Anteckningarna får vara högst 5 000 tecken."),
  })
  .refine((data) => data.licensingModel !== "per_seat" || data.totalSeats !== null, {
    message: "Ange antal licenser.",
    path: ["totalSeats"],
  })
  // Company-wide subscriptions have no seats; a leftover value from the form is dropped.
  .transform((data) => (data.licensingModel === "company_wide" ? { ...data, totalSeats: null } : data));

export type SubscriptionInput = z.infer<typeof subscriptionSchema>;
export const subscriptionFormFields = [
  "softwareId",
  "planName",
  "licensingModel",
  "totalSeats",
  "cost",
  "billingPeriod",
  "renewalDate",
  "ownerEmployeeId",
  "status",
  "notes",
] as const;

export const assignSeatSchema = z.object({ employeeId: z.uuid("Välj en anställd.") });
