import { z } from "zod";

// Optional amount typed the Swedish way: "12 345,50" becomes 12345.5, "" becomes null.
export const optionalMoney = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s\u00a0]/g, "").replace(",", "."))
  .refine((value) => value === "" || /^\d{1,10}(\.\d{1,2})?$/.test(value), "Ange ett belopp, t.ex. 12 345,50.")
  .transform((value) => (value === "" ? null : Number(value)));

// Shows a stored amount in an input the way the user would type it.
export function moneyInputValue(amount: number | null): string {
  return amount === null ? "" : String(amount).replace(".", ",");
}
