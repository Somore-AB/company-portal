import { z } from "zod";
import { subscriptionStatuses } from "@/features/software/labels";
import { optionalMoney } from "@/lib/money";
import { simTypes } from "./labels";
import { toE164 } from "./phone-number";

const emptyToNull = (value: string) => (value === "" ? null : value);
const optionalText = (max: number, tooLong: string) => z.string().trim().max(max, tooLong).transform(emptyToNull);
const optionalDate = z.string().trim().transform(emptyToNull).pipe(z.iso.date("Ange datum som ÅÅÅÅ-MM-DD.").nullable());

export const phoneSubscriptionSchema = z
  .object({
    phoneNumber: z
      .string()
      .transform((value) => toE164(value) ?? "")
      .pipe(z.string().min(1, "Ange ett telefonnummer, t.ex. 070-123 45 67.")),
    operator: z.string().trim().min(1, "Ange operatör.").max(100, "Operatören får vara högst 100 tecken."),
    planName: optionalText(200, "Planens namn får vara högst 200 tecken."),
    dataAllowance: optionalText(50, "Datamängden får vara högst 50 tecken."),
    simType: z.enum(simTypes, { error: "Välj typ av SIM." }),
    monthlyCost: optionalMoney,
    contractStart: optionalDate,
    contractEnd: optionalDate,
    status: z.enum(subscriptionStatuses, { error: "Välj status." }),
    notes: optionalText(5000, "Anteckningarna får vara högst 5 000 tecken."),
  })
  .refine((data) => !data.contractStart || !data.contractEnd || data.contractEnd >= data.contractStart, {
    message: "Avtalet kan inte sluta före det börjar.",
    path: ["contractEnd"],
  });

export type PhoneSubscriptionInput = z.infer<typeof phoneSubscriptionSchema>;
export const phoneSubscriptionFormFields = Object.keys(phoneSubscriptionSchema.shape) as (keyof PhoneSubscriptionInput)[];
