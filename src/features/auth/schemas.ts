import { z } from "zod";

export const emailSchema = z
  .string({ error: "Ange din e-postadress." })
  .trim()
  .min(1, "Ange din e-postadress.")
  .max(254, "E-postadressen är för lång.")
  .pipe(z.email("Ange en giltig e-postadress."));

// Minimum matches supabase/config.toml; Supabase Auth rejects passwords over 72 characters.
export const passwordSchema = z
  .string({ error: "Ange ett lösenord." })
  .min(8, "Lösenordet måste vara minst 8 tecken.")
  .max(72, "Lösenordet får vara högst 72 tecken.");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: "Ange ditt lösenord." }).min(1, "Ange ditt lösenord."),
});

export const setPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Lösenorden matchar inte.",
    path: ["confirmPassword"],
  });

export const totpCodeSchema = z
  .string({ error: "Ange koden från din autentiseringsapp." })
  .trim()
  .regex(/^\d{6}$/, "Ange den sexsiffriga koden från din autentiseringsapp.");

// Query parameters of the links in the invite and password reset emails.
export const emailLinkSchema = z.object({
  token_hash: z.string().min(1).max(512),
  type: z.enum(["invite", "recovery"]),
});
