import { z } from "zod";
import { fixedAreas, type FixedArea } from "./labels";

const emptyToNull = (value: string) => (value === "" ? null : value);

export const fixedAreaSchema = z.enum(fixedAreas as [FixedArea, ...FixedArea[]]);

export const customNameSchema = z
  .string()
  .trim()
  .min(1, "Ange ett namn på området.")
  .max(100, "Namnet får vara högst 100 tecken.");

// One cell of the area × company table. An empty choice means nobody (fixed area)
// or that the area doesn't apply to the company (custom area).
const cellSchema = z.object({
  companyId: z.uuid("Ogiltig förfrågan."),
  userId: z.string().trim().transform(emptyToNull).pipe(z.uuid("Ogiltigt val.").nullable()),
  notes: z.string().trim().max(500, "Anteckningen får vara högst 500 tecken.").transform(emptyToNull),
});
export type Cell = z.infer<typeof cellSchema>;

export const cellsSchema = z.array(cellSchema).max(100);

// Form fields are named user_<companyId> and notes_<companyId>.
export function readCells(formData: FormData): unknown[] {
  return [...formData.keys()]
    .filter((key) => key.startsWith("user_"))
    .map((key) => {
      const companyId = key.slice("user_".length);
      return {
        companyId,
        userId: String(formData.get(key) ?? ""),
        notes: String(formData.get(`notes_${companyId}`) ?? ""),
      };
    });
}
