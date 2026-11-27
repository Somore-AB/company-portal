import { z } from "zod";
import { emailSchema } from "@/features/auth/schemas";

export const fullNameSchema = z
  .string({ error: "Ange namn." })
  .trim()
  .min(1, "Ange namn.")
  .max(200, "Namnet är för långt.");

const accountBase = {
  email: emailSchema,
  fullName: fullNameSchema,
};

export const rolesSchema = z.object({
  headAdmin: z.boolean(),
  companyIds: z
    .array(z.uuid("Ogiltigt företag."))
    .max(100, "För många företag valda.")
    .transform((ids) => [...new Set(ids)]),
});

export const newAccountSchema = z.discriminatedUnion(
  "role",
  [
    z.object({ ...accountBase, role: z.literal("head_admin") }),
    z.object({
      ...accountBase,
      role: z.literal("company_admin"),
      companyIds: z
        .array(z.uuid("Ogiltigt företag."))
        .min(1, "Välj minst ett företag.")
        .max(100, "För många företag valda.")
        .transform((ids) => [...new Set(ids)]),
    }),
  ],
  { error: "Välj en roll." },
);

export type NewAccountInput = z.infer<typeof newAccountSchema>;
