import { z } from "zod";

// Parameters that usually carry a login or session (e.g. "__lovable_receipt",
// "access_token"). A saved link with one would hand that login to everyone who can
// see the portal, so such links are refused.
const LOGIN_PARAMETER = /token|receipt|session|secret|passw|otp|jwt|auth|signature|api_?key|access_?key/i;

export function hasLoginParameter(url: URL): boolean {
  const names = [...url.searchParams.keys()];
  // Single-page apps keep parameters after the # too, e.g. "#/callback?code=…" or "#access_token=…".
  const hash = url.hash.slice(1);
  const hashQuery = hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : hash;
  if (hashQuery.includes("=")) names.push(...new URLSearchParams(hashQuery).keys());
  return names.some((name) => LOGIN_PARAMETER.test(name));
}

const linkUrl = z
  .string()
  .trim()
  .min(1, "Ange en adress.")
  .max(2000, "Adressen får vara högst 2 000 tecken.")
  .transform((value, ctx) => {
    let url: URL;
    try {
      // "www.rexel.se" is accepted and saved as https://www.rexel.se/.
      url = new URL(value.includes("://") ? value : `https://${value}`);
    } catch {
      ctx.addIssue({ code: "custom", message: "Ange en giltig adress, t.ex. https://www.exempel.se." });
      return z.NEVER;
    }
    if (url.protocol !== "https:") {
      ctx.addIssue({ code: "custom", message: "Adressen måste börja med https://." });
      return z.NEVER;
    }
    if (url.username || url.password) {
      ctx.addIssue({ code: "custom", message: "Adressen får inte innehålla användarnamn eller lösenord." });
      return z.NEVER;
    }
    if (hasLoginParameter(url)) {
      ctx.addIssue({
        code: "custom",
        message: "Länken ser ut att innehålla en inloggningskod. Ta bort delen efter ? eller # och försök igen.",
      });
      return z.NEVER;
    }
    if (url.href.length > 2000) {
      ctx.addIssue({ code: "custom", message: "Adressen får vara högst 2 000 tecken." });
      return z.NEVER;
    }
    return url.href;
  });

export const linkSchema = z.object({
  groupName: z.string().trim().min(1, "Ange en grupp, t.ex. Hemsidor.").max(50, "Gruppen får vara högst 50 tecken."),
  name: z.string().trim().min(1, "Ange ett namn på länken.").max(100, "Namnet får vara högst 100 tecken."),
  url: linkUrl,
});

export type LinkInput = z.infer<typeof linkSchema>;
export const linkFormFields = Object.keys(linkSchema.shape) as (keyof LinkInput)[];
