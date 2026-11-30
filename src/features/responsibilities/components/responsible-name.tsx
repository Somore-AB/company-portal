import type { Responsibility } from "../queries";

export function ResponsibleName({ responsibility }: { responsibility: Pick<Responsibility, "name" | "email" | "hasAccess"> }) {
  return (
    <>
      <a href={`mailto:${responsibility.email}`} className="text-foreground underline-offset-4 hover:underline">
        {responsibility.name}
      </a>
      {!responsibility.hasAccess && <span className="text-destructive"> (har inte längre åtkomst)</span>}
    </>
  );
}
