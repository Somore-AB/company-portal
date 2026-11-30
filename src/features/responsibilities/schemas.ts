import { z } from "zod";
import { fixedAreas, type FixedArea } from "./labels";

const emptyToNull = (value: string) => (value === "" ? null : value);

const notes = z.string().trim().max(500, "Anteckningen får vara högst 500 tecken.").transform(emptyToNull);
const customName = z.string().trim().min(1, "Ange ett namn på området.").max(100, "Namnet får vara högst 100 tecken.");

export const fixedAreaSchema = z.enum(fixedAreas as [FixedArea, ...FixedArea[]]);

// An empty choice clears the area.
export const areaResponsibleSchema = z.object({
  userId: z.string().trim().transform(emptyToNull).pipe(z.uuid("Ogiltigt val.").nullable()),
  notes,
});

export const customAreaSchema = z.object({
  name: customName,
  userId: z.uuid("Välj en ansvarig."),
  notes,
});
