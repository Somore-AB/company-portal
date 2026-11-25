import { notFound } from "next/navigation";
import { z } from "zod";

// Route ids come from the URL; anything that isn't a UUID is a 404, not a query.
export function uuidParam(value: string): string {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) notFound();
  return parsed.data;
}
