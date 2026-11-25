import { z } from "zod";
import { emailSchema } from "@/features/auth/schemas";

const inviteBase = {
  email: emailSchema,
  fullName: z
    .string({ error: "Ange namn." })
    .trim()
    .min(1, "Ange namn.")
    .max(200, "Namnet är för långt."),
};

export const inviteSchema = z.discriminatedUnion(
  "role",
  [
    z.object({ ...inviteBase, role: z.literal("head_admin") }),
    z.object({
      ...inviteBase,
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

export type InviteInput = z.infer<typeof inviteSchema>;
