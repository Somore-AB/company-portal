import { z } from "zod";
import { assetOwnerships, manualAssetStatuses } from "@/features/assets/labels";
import { fuelTypes } from "./labels";

const emptyToNull = (value: string) => (value === "" ? null : value);
const optionalText = (max: number, tooLong: string) => z.string().trim().max(max, tooLong).transform(emptyToNull);
const optionalDate = z.string().trim().transform(emptyToNull).pipe(z.iso.date("Ange datum som ÅÅÅÅ-MM-DD.").nullable());

// Same normalization as the database trigger: uppercase letters and digits only.
export function normalizeRegistration(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

const optionalInteger = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((value) => value.replace(/\s/g, ""))
    .refine((value) => value === "" || /^\d+$/.test(value), message)
    .transform((value) => (value === "" ? null : Number(value)))
    .pipe(z.number().int().min(min, message).max(max, message).nullable());

export const vehicleSchema = z.object({
  registrationNumber: z
    .string()
    .transform(normalizeRegistration)
    .pipe(z.string().regex(/^[A-Z0-9]{2,10}$/, "Ange ett registreringsnummer, t.ex. ABC 123.")),
  make: z.string().trim().min(1, "Ange märke.").max(100, "Märket får vara högst 100 tecken."),
  model: optionalText(100, "Modellen får vara högst 100 tecken."),
  modelYear: optionalInteger(1950, 2100, "Ange ett årtal mellan 1950 och 2100."),
  fuelType: z
    .string()
    .transform(emptyToNull)
    .pipe(z.enum(fuelTypes, { error: "Välj drivmedel." }).nullable()),
  ownership: z.enum(assetOwnerships, { error: "Välj ägandeform." }),
  leaseEndDate: optionalDate,
  insurer: optionalText(200, "Försäkringsbolaget får vara högst 200 tecken."),
  insuranceRenewalDate: optionalDate,
  nextInspectionDate: optionalDate,
  mileage: optionalInteger(0, 5_000_000, "Ange mätarställning i hela km."),
  // Absent while lent out: the status then follows the loan.
  status: z.enum(manualAssetStatuses, { error: "Välj en status." }).optional(),
  fuelCardRef: optionalText(50, "Referensen får vara högst 50 tecken."),
  notes: optionalText(5000, "Anteckningarna får vara högst 5 000 tecken."),
});

export type VehicleInput = z.infer<typeof vehicleSchema>;
export const vehicleFormFields = Object.keys(vehicleSchema.shape) as (keyof VehicleInput)[];
