import { z } from "zod";
import { assetOwnerships, assetStatuses, assetTypes, manualAssetStatuses, returnStatuses } from "./labels";

const emptyToNull = (value: string) => (value === "" ? null : value);
const optionalText = (max: number, tooLong: string) => z.string().trim().max(max, tooLong).transform(emptyToNull);
const optionalDate = z
  .string()
  .trim()
  .transform(emptyToNull)
  .pipe(z.iso.date("Ange datum som ÅÅÅÅ-MM-DD.").nullable());

// Swedish input like "12 345,50" becomes 12345.5.
const optionalMoney = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s ]/g, "").replace(",", "."))
  .refine((value) => value === "" || /^\d{1,10}(\.\d{1,2})?$/.test(value), "Ange ett belopp, t.ex. 12 345,50.")
  .transform((value) => (value === "" ? null : Number(value)));

export const assetSchema = z.object({
  assetTag: z.string().trim().min(1, "Ange en tagg.").max(50, "Taggen får vara högst 50 tecken."),
  assetType: z.enum(assetTypes, { error: "Välj en typ." }),
  name: z.string().trim().min(1, "Ange ett namn.").max(200, "Namnet får vara högst 200 tecken."),
  brand: optionalText(100, "Märket får vara högst 100 tecken."),
  model: optionalText(100, "Modellen får vara högst 100 tecken."),
  serialNumber: optionalText(100, "Serienumret får vara högst 100 tecken."),
  ownership: z.enum(assetOwnerships, { error: "Välj ägandeform." }),
  // Absent when the asset is lent out: its status then follows the loan.
  status: z.enum(manualAssetStatuses, { error: "Välj en status." }).optional(),
  purchaseDate: optionalDate,
  purchaseCost: optionalMoney,
  supplier: optionalText(200, "Leverantören får vara högst 200 tecken."),
  warrantyUntil: optionalDate,
  nextInspectionDate: optionalDate,
  notes: optionalText(5000, "Anteckningarna får vara högst 5 000 tecken."),
});

export type AssetInput = z.infer<typeof assetSchema>;
export const assetFormFields = Object.keys(assetSchema.shape) as (keyof AssetInput)[];

export const assetListQuerySchema = z.object({
  q: z.string().trim().max(100).catch(""),
  category: z.string().max(50).optional().catch(undefined),
  type: z.enum(assetTypes).optional().catch(undefined),
  status: z.enum(assetStatuses).optional().catch(undefined),
  archived: z.literal("1").optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

export type AssetListQuery = z.infer<typeof assetListQuerySchema>;

export const assignSchema = z.object({
  employeeId: z.uuid("Välj en anställd."),
  notes: optionalText(2000, "Anteckningen får vara högst 2 000 tecken."),
});

export const returnSchema = z.object({
  returnStatus: z.enum(returnStatuses, { error: "Välj skick vid återlämning." }),
});
