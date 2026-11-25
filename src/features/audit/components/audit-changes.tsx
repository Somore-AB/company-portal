import { changedFields } from "../schemas";

function show(value: unknown): string {
  if (value === null || value === undefined) return "–";
  return typeof value === "string" ? value : JSON.stringify(value);
}

// Values are rendered as text, so React escapes them.
export function AuditChanges({ oldData, newData }: { oldData: unknown; newData: unknown }) {
  const changes = changedFields(oldData, newData);
  if (changes.length === 0) return <span className="text-muted-foreground">Inga synliga ändringar</span>;

  return (
    <details>
      <summary className="cursor-pointer text-muted-foreground">
        {changes.length === 1 ? "1 fält" : `${changes.length} fält`}
      </summary>
      <dl className="mt-2 grid gap-1 font-mono text-xs">
        {changes.map((change) => (
          <div key={change.field} className="grid gap-0.5">
            <dt className="font-semibold">{change.field}</dt>
            <dd className="break-all">
              {show(change.before)} → {show(change.after)}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
