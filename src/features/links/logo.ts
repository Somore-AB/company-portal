import "server-only";
import { sniffImageType } from "./icon-utils";

// Fits the icon column (base64 adds a third) with room to spare.
export const LOGO_MAX_BYTES = 80 * 1024;

// An uploaded logo from the form's "logo" field. The type comes from the file's
// first bytes, not its name or the browser's claim; SVG and anything else is refused.
export async function readLogo(formData: FormData): Promise<{ icon: string | null } | { error: string }> {
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) return { icon: null };
  if (file.size > LOGO_MAX_BYTES) return { error: "Loggan får vara högst 80 KB." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type) return { error: "Loggan måste vara en PNG-, JPG-, WebP-, GIF- eller ICO-bild." };
  return { icon: `data:image/${type};base64,${Buffer.from(bytes).toString("base64")}` };
}
