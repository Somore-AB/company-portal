import { z } from "zod";
import { fixedAreas, type FixedArea } from "./labels";

const emptyToNull = (value: string) => (value === "" ? null : value);

export const fixedAreaSchema = z.enum(fixedAreas as [FixedArea, ...FixedArea[]]);

// A module area's own name; empty means the built-in name.
export const areaLabelSchema = z.string().trim().max(100, "Namnet får vara högst 100 tecken.").transform(emptyToNull);

export const customNameSchema = z
  .string()
  .trim()
  .min(1, "Ange ett namn på området.")
  .max(100, "Namnet får vara högst 100 tecken.");

// One cell of the area × company table: whether the area is shown in that company
// ("Visa"), who handles it (empty = nobody) and a note.
const cellSchema = z.object({
  companyId: z.uuid("Ogiltig förfrågan."),
  show: z.boolean(),
  userId: z.string().trim().transform(emptyToNull).pipe(z.uuid("Ogiltigt val.").nullable()),
  notes: z.string().trim().max(500, "Anteckningen får vara högst 500 tecken.").transform(emptyToNull),
});
export type Cell = z.infer<typeof cellSchema>;

export const cellsSchema = z.array(cellSchema).max(100);

// Form fields are named user_<companyId>, notes_<companyId> and show_<companyId>
// (a checkbox: present only when ticked).
export function readCells(formData: FormData): unknown[] {
  return [...formData.keys()]
    .filter((key) => key.startsWith("user_"))
    .map((key) => {
      const companyId = key.slice("user_".length);
      return {
        companyId,
        show: formData.get(`show_${companyId}`) === "1",
        userId: String(formData.get(key) ?? ""),
        notes: String(formData.get(`notes_${companyId}`) ?? ""),
      };
    });
}
